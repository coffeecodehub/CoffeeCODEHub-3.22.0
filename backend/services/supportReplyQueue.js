/** Durable asynchronous replies. POST acknowledges a saved message; this worker performs inference.
 * Mongo leases permit crash recovery. Reply uniqueness + client keys prevent double-send on retries.
 * Run inside a persistent Express process (or run support:once using cron on restricted hosting).
 */
const crypto=require('node:crypto');
const Message=require('../models/SupportMessage');
const Conversation=require('../models/SupportConversation');
const {settings,isHuman,emit,bus}=require('./supportHandoff');
const {replyFromSupport,ollamaConfig}=require('./supportModel');
const {historyForTurn}=require('./supportHistory');
const {publicSources}=require('./supportLinks');
const progress=new Map();
let running=false,timer=null,stopped=false;
const owner=()=>crypto.randomBytes(16).toString('hex');
function publicProgress(id){return progress.get(String(id))||null;}
function publish(conversation,message,phase,text=''){
 const value={messageId:String(message._id),phase,text:text.slice(0,2400)};
 progress.set(String(conversation._id),value);
 bus.emit('progress',String(conversation._id),value);
}
async function finishState(job,state,extra={}){
 return Message.updateOne({_id:job._id,replyOwner:job.replyOwner},{$set:{replyState:state,...extra},$unset:{replyLeaseUntil:1,replyOwner:1}});
}
async function applyHandoff(job,intent){
 if(!['meeting-request','human-request','processing-failed'].includes(intent))return;
 const meeting=intent==='meeting-request';
 const state={mode:'human',lastHandoffJob:job._id,needsAttention:meeting?'Meeting request: confirm availability with the visitor.':intent==='processing-failed'?'The assistant could not answer after retries. Review the saved visitor message.':'Visitor requested a team member.'};
 if(meeting)state.meetingRequest={requestedAt:job.createdAt,message:job.text,status:'requested'};
 // Replaying a saved reply must not increment unread twice or undo a newer admin decision.
 const changes=await Conversation.updateOne({_id:job.conversation,status:'open',lastHandoffJob:{$ne:job._id},
  $or:[{lastControlAt:null},{lastControlAt:{$lt:job.createdAt}}]},{$set:state,$inc:{unreadAdmin:1}});
 if(changes.modifiedCount)bus.emit('control',String(job.conversation));
}
async function processOne(){
 const now=new Date(),leaseMs=ollamaConfig().timeout+30000,token=owner();
 const job=await Message.findOneAndUpdate({role:'visitor',
  $or:[{replyState:'queued'},{replyState:'processing',replyLeaseUntil:{$lt:now}}]
 },{$set:{replyState:'processing',replyOwner:token,replyLeaseUntil:new Date(Date.now()+leaseMs),replyStartedAt:now},$inc:{replyAttempts:1}},
 {sort:{createdAt:1,_id:1},returnDocument:'after'});
 if(!job)return false;
 let locked=null,controlHandler=null;const controller=new AbortController();
 try{
  const conversation=await Conversation.findById(job.conversation);const global=await settings();
  if(!conversation||conversation.status!=='open'||conversation.expiresAt&&conversation.expiresAt<=now){await finishState(job,'human');return true;}
  const existing=await Message.findOne({replyFor:job._id}).lean();
  if(existing){
   await applyHandoff(job,existing.replyIntent);
   await finishState(job,existing.replyIntent==='processing-failed'?'failed':'complete',{replyMode:existing.replyMode||'saved-reply'});return true;
  }
  if(isHuman(conversation,global)){await finishState(job,'human');emit(conversation._id);return true;}
  locked=await Conversation.findOneAndUpdate({_id:conversation._id,$or:[{aiLeaseUntil:null},{aiLeaseUntil:{$exists:false}},{aiLeaseUntil:{$lt:now}}]},
   {$set:{aiLeaseUntil:new Date(Date.now()+leaseMs),aiOwner:token}},{returnDocument:'after'});
  if(!locked){await finishState(job,'queued');return false;}
  controlHandler=async id=>{if(id!=='all'&&id!==String(conversation._id))return;
   try{const [c,g]=await Promise.all([Conversation.findById(conversation._id),settings()]);
    if(!c||c.status!=='open'||isHuman(c,g))controller.abort(new Error('Human takeover'));
   }catch{controller.abort(new Error('Unable to verify chat control'));}
  };
  bus.on('control',controlHandler);
  publish(conversation,job,'checking');emit(conversation._id);
  const rows=await Message.find({conversation:conversation._id}).sort({createdAt:1,_id:1}).lean();
  const history=historyForTurn(rows,job);
  let lastUpdate=0;
  const onDelta=text=>{if(controller.signal.aborted)return;if(Date.now()-lastUpdate>180){lastUpdate=Date.now();publish(conversation,job,'generating',text);}};
  const result=await replyFromSupport(job.text,history,{onDelta,signal:controller.signal,knowledgeOnly:job.replyAttempts>2});
  const [fresh,after]=await Promise.all([Conversation.findById(conversation._id),settings()]);
  if(controller.signal.aborted||!fresh||fresh.status!=='open'||isHuman(fresh,after)){await finishState(job,'human');return true;}
  // Do not publish work from a stale/reclaimed lease.
  const lease=await Message.findOne({_id:job._id,replyOwner:token,replyState:'processing'}).lean();
  if(!lease||fresh.aiOwner!==token)return true;
  try{
   await Message.create({conversation:conversation._id,role:'ai',text:result.text,replyFor:job._id,replyMode:result.mode,
    replyIntent:result.intent,sources:publicSources(result.sources),
    expiresAt:conversation.expiresAt||new Date(Date.now()+90*86400000)});
   await Conversation.updateOne({_id:conversation._id},{$inc:{unreadVisitor:1},$set:{lastMessageAt:new Date()}});
  }catch(e){if(e.code!==11000)throw e;}
  if(result.action==='human-handoff')await applyHandoff(job,result.intent);
  await finishState(job,'complete',{replyMode:result.mode,replyError:''});
 }catch(e){
  if(controller.signal.aborted){await finishState(job,'human');}
  else{
   console.error('[support-reply]',e.name||'Error',String(e.message||'').slice(0,180));
   // A terminal failure must not leave the visitor waiting for an answer that
   // will never arrive. Save one durable notice and flag the inbox for a human.
   if(job.replyAttempts>=3){
    try{
     const prior=await Message.findOne({_id:job._id,replyOwner:token,replyState:'processing'}).lean();
     if(prior){
      try{
       await Message.create({conversation:job.conversation,role:'system',text:'Your message is saved, but the assistant could not prepare a reply. A team member can review it here.',replyFor:job._id,replyIntent:'processing-failed',replyMode:'human-handoff',expiresAt:job.expiresAt||new Date(Date.now()+90*86400000)});
       await Conversation.updateOne({_id:job.conversation},{$inc:{unreadVisitor:1},$set:{lastMessageAt:new Date()}});
      }catch(writeError){if(writeError.code!==11000)throw writeError;}
      await applyHandoff(job,'processing-failed');
     }
    }catch(writeError){console.error('[support-failure-notice]',writeError.name||'Error');}
   }
   await finishState(job,job.replyAttempts>=3?'failed':'queued',{replyError:String(e.message||'Processing failed').slice(0,250)}).catch(()=>{});
  }
 }finally{
  if(controlHandler)bus.off('control',controlHandler);
  progress.delete(String(job.conversation));
  if(locked)await Conversation.updateOne({_id:job.conversation,aiOwner:token},{$unset:{aiOwner:1,aiLeaseUntil:1}}).catch(()=>{});
  emit(job.conversation);
 }
 return true;
}
async function processReplies({limit=1}={}){
 if(running)return 0;running=true;let count=0;
 try{for(let i=0;i<limit;i++){if(!await processOne())break;count++;}}
 finally{running=false;}
 return count;
}
function kick(){if(stopped)return;setImmediate(()=>processReplies().catch(e=>console.error('[support-reply-worker]',e.name||'Error')));}
function start(){stopped=false;if(timer)return;timer=setInterval(kick,1000);timer.unref?.();kick();}
function stop(){stopped=true;if(timer)clearInterval(timer);timer=null;bus.emit('control','all');}
module.exports={processReplies,processOne,start,stop,kick,publicProgress};
