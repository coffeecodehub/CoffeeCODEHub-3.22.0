/** One durable EMAIL job per chat session, created only after its first visitor message.
 * No chat WhatsApp notification or external handoff. Form notifications elsewhere are untouched.
 * Provider failures are logged/retried outside the visitor's request.
 */
const Conversation=require('../models/SupportConversation');
const Message=require('../models/SupportMessage');
const {enqueueOwnerNotice,adminLink,processNotifications}=require('./ownerNotifications');
let running=false,timer=null;
const allowedChannels=()=>['email'];
async function postNotifications(conversation){
 const first=await Message.findOne({conversation:conversation._id,role:'visitor'}).sort({createdAt:1,_id:1}).lean();
 if(!first)return false;
 const sessionId=String(conversation._id),timestamp=new Date(first.createdAt).toISOString();
 const jobs=await enqueueOwnerNotice('New chat started on website',String(first.text||'').slice(0,1400),
  adminLink(`?section=Support&conversation=${sessionId}`),
  {sessionId,firstMessage:first.text,timestamp,name:conversation.name,email:conversation.email,phone:conversation.phone,pageUrl:conversation.pageUrl},
  `chat-first-message:${sessionId}`,{channels:['email']});
 if(jobs.length!==1)throw new Error('Could not persist the session email notification');
 return true;
}
async function processSupportNotices({limit=10}={}){
 if(running)return 0;running=true;let count=0;
 try{
  // Compatibility with pre-existing contact flags: never mail a contact-only session.
  const pendingContacts=await Conversation.find({contactNoticePending:true}).sort({createdAt:1}).limit(limit);
  for(const c of pendingContacts){try{await postNotifications(c);await Conversation.updateOne({_id:c._id},{$set:{contactNoticePending:false}});}catch(e){console.error('[support-notice]',e.message||e.name);}}
  const entries=await Message.find({role:'visitor',noticeState:'pending'}).sort({createdAt:1,_id:1}).limit(limit);
  for(const m of entries){try{
   const c=await Conversation.findById(m.conversation);
   if(c)await postNotifications(c); // Same unique DB key on every retry/message: no second job.
   await Message.updateOne({_id:m._id},{$set:{noticeState:'done'}});count++;
  }catch(e){console.error('[support-notice]',e.message||e.name);}}
 }finally{running=false;}
 return count;
}
function kick(){setImmediate(async()=>{try{await processSupportNotices();if(processNotifications&&process.env.OWNER_NOTIFY_WORKER==='in-process')await processNotifications({limit:8});}catch(e){console.error('[support-notice-worker]',e.message||e.name);}});}
function start(){if(timer)return;timer=setInterval(kick,2500);timer.unref?.();kick();}
function stop(){clearInterval(timer);timer=null;}
module.exports={processSupportNotices,postNotifications,start,stop,kick,allowedChannels};
