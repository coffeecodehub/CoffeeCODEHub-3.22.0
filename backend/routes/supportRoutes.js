const router=require('express').Router();
const crypto=require('node:crypto');
const rateLimit=require('express-rate-limit');
const auth=require('../middleware/auth');
const Conversation=require('../models/SupportConversation');
const Message=require('../models/SupportMessage');
const Settings=require('../models/SupportSettings');
const OwnerNotification=require('../models/OwnerNotification');
const {settings,isHuman,emit,append,holdingMessage,bus,controlChanged}=require('../services/supportHandoff');
const replyQueue=require('../services/supportReplyQueue');
const noticeQueue=require('../services/supportNotices');
const {contactPayload,saveSupportLead,updateSupportLead}=require('../services/supportLead');
const {enqueueOwnerNotice,adminLink}=require('../services/ownerNotifications');
const {validId}=require('../utils/validation');
const {hashToken}=require('../services/candidateAccess');
const {modelProvider,ollamaConfig}=require('../services/supportModel');
const {loadKnowledge}=require('../services/supportKnowledge');
const {publicSources,bookingUrl}=require('../services/supportLinks');
const text=(v,max=1000)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000b-\u001f]/g,'').trim().slice(0,max):'';
const limiter=(limit,windowMs)=>rateLimit({windowMs,limit,standardHeaders:'draft-7',legacyHeaders:false,
 message:{success:false,message:'Too many requests. Please wait before trying again.'}});
// Reads/polls and chat writes must NOT share the old 100/hour budget.
const readLimit=limiter(1500,5*60*1000),messageLimit=limiter(120,10*60*1000),created=limiter(7,60*60*1000),eventLimit=limiter(60,5*60*1000);
const handle=fn=>(req,res,next)=>Promise.resolve(fn(req,res)).catch(next);
const viewConversation=(c,g)=>({id:String(c._id),name:c.name,email:c.email,phone:c.phone,status:c.status,mode:c.mode,
 humanActive:isHuman(c,g),unreadAdmin:c.unreadAdmin,unreadVisitor:c.unreadVisitor,lastMessageAt:c.lastMessageAt,createdAt:c.createdAt});
const viewMessage=(m,g={})=>({id:String(m._id),role:m.role,text:m.text,createdAt:m.createdAt,
 ...(m.clientMessageId?{clientMessageId:m.clientMessageId}:{}),...(m.replyFor?{replyFor:String(m.replyFor)}:{}),
 ...(m.role==='ai'?{sources:publicSources(m.sources)}:{}),
 ...(m.role==='ai'&&m.replyIntent==='meeting-request'&&g.bookingUrl?{bookingUrl:g.bookingUrl}:{}),
 ...(m.replyMode?{mode:m.replyMode}:{}),...(m.role==='visitor'?{replyState:m.replyState}:{}),status:m.status||'sent'});
async function visitor(req){
 const token=String(req.headers['x-support-token']||'');
 if(!validId(req.params.id)||!/^[a-f0-9]{64}$/i.test(token))return null;
 return Conversation.findOne({_id:req.params.id,tokenHash:hashToken(token),status:'open',
  $or:[{expiresAt:{$gt:new Date()}},{expiresAt:null},{expiresAt:{$exists:false}}]});
}
async function chatData(c,g){
 const messages=(await Message.find({conversation:c._id}).sort({createdAt:-1,_id:-1}).limit(220).lean()).reverse();
 const waiting=messages.find(m=>m.role==='visitor'&&['queued','processing'].includes(m.replyState));
 const live=replyQueue.publicProgress(c._id);
 const pending=!isHuman(c,g)&&waiting?{messageId:String(waiting._id),phase:waiting.replyState==='queued'?'queued':'checking',
  ...(live&&live.messageId===String(waiting._id)?live:{})}:null;
 return {success:true,conversation:viewConversation(c,g),messages:messages.map(m=>viewMessage(m,g)),pending};
}
function sse(req,res,eventName){
 res.set({'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'private, no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders?.();
 res.write('retry: 3000\nevent: ready\ndata: {}\n\n');
 const update=()=>{if(!res.writableEnded)res.write('event: update\ndata: {}\n\n');};
 const control=id=>{if(id==='all'||id===eventName)update();};
 const progress=(id,data)=>{if(id===eventName&&!res.writableEnded)res.write(`event: progress\ndata: ${JSON.stringify(data)}\n\n`);};
 bus.on(eventName,update);bus.on('control',control);if(eventName!=='all')bus.on('progress',progress);
 const heartbeat=setInterval(()=>{if(!res.writableEnded)res.write(': keepalive\n\n');},15000);
 const timeout=setTimeout(()=>{if(!res.writableEnded)res.end();},90000);
 const cleanup=()=>{clearInterval(heartbeat);clearTimeout(timeout);bus.off(eventName,update);bus.off('control',control);bus.off('progress',progress);};
 req.on('close',cleanup);res.on('close',cleanup);
}
const {wantsHuman:humanRequested}=require('../services/supportDialogue');
const {requestsMeeting}=require('../services/websiteAnswerPlan');
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('Referrer-Policy','no-referrer');next();});
router.post('/conversations',created,handle(async(req,res)=>{
 const b=req.body||{};if(b.website||b.honeypot)return res.status(400).json({success:false,message:'Request rejected'});
 if(b.consent!==true)return res.status(422).json({success:false,message:'Please consent before starting a conversation'});
 let contact;try{contact=contactPayload(b);}catch(e){return res.status(e.status||422).json({success:false,message:e.message});}
 const {name,email,phone,pageUrl}=contact;
 const token=crypto.randomBytes(32).toString('hex'),g=await settings();
 const conversation=await Conversation.create({tokenHash:hashToken(token),name,email,phone,pageUrl,consentAt:new Date(),
  contactNoticePending:false,expiresAt:new Date(Date.now()+90*86400000)});
 try{await saveSupportLead(conversation);}catch(e){await Conversation.deleteOne({_id:conversation._id}).catch(()=>{});throw e;}
 await append(conversation,'system',isHuman(conversation,g)?'Your message will go to the team. You can type your question now.':'Hi! Ask about CoffeeCODEHub websites, apps, design or other published services. You can also ask for a human.');
 res.status(201).json({success:true,conversation:viewConversation(conversation,g),token});
 noticeQueue.kick();
}));
router.get('/conversations/:id',readLimit,handle(async(req,res)=>{
 const c=await visitor(req);if(!c)return res.status(401).json({success:false,message:'Invalid or expired chat access'});
 const g=await settings();await holdingMessage(c,g);
 const data=await chatData(c,g);await Conversation.updateOne({_id:c._id},{$set:{unreadVisitor:0}});
 res.json(data);
}));
router.get('/conversations/:id/events',eventLimit,handle(async(req,res)=>{const c=await visitor(req);if(!c)return res.sendStatus(401);sse(req,res,String(c._id));}));
router.post('/conversations/:id/messages',messageLimit,handle(async(req,res)=>{
 const c=await visitor(req);if(!c)return res.status(401).json({success:false,message:'Invalid or expired chat access'});
 if(!c.email||!c.phone)return res.status(409).json({success:false,message:'Email and phone number are required. Please start a new chat.'});
 const input=req.body||{},msg=text(input.text,1800);
 if(typeof input.text!=='string'||!msg||input.text.length>1800)return res.status(422).json({success:false,message:'Message must be 1 to 1800 characters'});
 const supplied=input.clientMessageId;
 if(supplied!==undefined&&(typeof supplied!=='string'||!/^[a-zA-Z0-9_-]{12,100}$/.test(supplied)))return res.status(422).json({success:false,message:'Invalid message reference'});
 const clientMessageId=supplied||crypto.randomUUID(),clientKey=`visitor:${c._id}:${clientMessageId}`;
 const existing=await Message.findOne({clientKey}).lean();
 if(existing){
  if(existing.text!==msg)return res.status(409).json({success:false,message:'This message reference was already used for different text.'});
  return res.json({success:true,message:viewMessage(existing),duplicate:true,reply:null,mode:existing.replyState});
 }
 if(c.turns>=100)return res.status(429).json({success:false,message:'Chat message limit reached'});
 // Let the reply worker record meeting details even when the visitor also asks for a human.
 const meetingViaWorker=process.env.SUPPORT_WEBSITE_ONLY!=='false'&&requestsMeeting(msg);
 const explicitHuman=humanRequested(msg)&&!meetingViaWorker,g=await settings();
 const waiting=await Message.countDocuments({conversation:c._id,role:'visitor',replyState:{$in:['queued','processing']}});
 if(waiting>=3&&!explicitHuman)return res.status(429).json({success:false,message:'Your earlier messages are saved. Please let the assistant finish before sending more.'});
 if(explicitHuman)c.mode='human';
 const human=isHuman(c,g),urgent=explicitHuman||/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(msg)||/(?:\+?92|0)3\d{9}/.test(msg);
 let m;
 try{m=await Message.create({conversation:c._id,role:'visitor',text:msg,clientKey,clientMessageId,
  replyState:human?'human':'queued',noticeState:'pending',noticeUrgent:urgent,noticeEvent:urgent?'Human or contact request':'Visitor chat message',expiresAt:c.expiresAt});}
 catch(e){if(e.code!==11000)throw e;const prior=await Message.findOne({clientKey}).lean();if(!prior)throw e;if(prior.text!==msg)return res.status(409).json({success:false,message:'Message reference conflict'});return res.json({success:true,message:viewMessage(prior),duplicate:true,reply:null,mode:prior.replyState});}
 await Conversation.updateOne({_id:c._id},{$inc:{unreadAdmin:1,turns:1},$set:{lastMessageAt:new Date(),holdingSentAt:null,...(explicitHuman?{mode:'human',lastControlAt:new Date(),needsAttention:'Visitor requested a team member.'}:{})}});
 if(explicitHuman)controlChanged(String(c._id));
 emit(c._id);
 // ACK immediately after durable persistence. No LLM / email / WhatsApp calls on this request path.
 res.status(202).json({success:true,conversation:viewConversation(c,g),message:viewMessage(m),reply:null,mode:human?'human':'queued',
  pending:human?null:{messageId:String(m._id),phase:'queued'}});
 updateSupportLead(c,msg).catch(e=>console.error('[support-lead]',e.name||'Error'));
 noticeQueue.kick();replyQueue.kick();
}));
router.get('/admin/config',auth,handle(async(req,res)=>res.json({success:true,data:await settings()})));
router.put('/admin/config',auth,handle(async(req,res)=>{
 const body=req.body||{},set={};
 if(Object.hasOwn(body,'bookingUrl')){
  const value=body.bookingUrl;
  if(typeof value!=='string'||value.trim()&&!bookingUrl(value))return res.status(422).json({success:false,message:'Use a public HTTPS Google appointment schedule or Calendly booking link without tracking parameters.'});
  set.bookingUrl=bookingUrl(value);
 }
 for(const key of ['humanAvailable','holdingMessageEnabled','notificationEmail','notificationWhatsApp'])if(typeof body[key]==='boolean')set[key]=body[key];
 for(const key of ['holdingDelayMinutes','noticeThrottleMinutes'])if(body[key]!==undefined){const n=Number(body[key]),max=key==='holdingDelayMinutes'?30:60;if(!Number.isInteger(n)||n<1||n>max)return res.status(422).json({success:false,message:`Invalid ${key}`});set[key]=n;}
 await Settings.findOneAndUpdate({key:'support'},{$set:set},{upsert:true,returnDocument:'after',setDefaultsOnInsert:true,runValidators:true});
 controlChanged('all');res.json({success:true,data:await settings()});
}));
router.get('/admin/diagnostics',auth,handle(async(req,res)=>{
 const [queued,processing,failed]=await Promise.all(['queued','processing','failed'].map(replyState=>Message.countDocuments({role:'visitor',replyState})));
 res.json({success:true,data:{provider:modelProvider(),model:ollamaConfig().model,timeoutMs:ollamaConfig().timeout,context:ollamaConfig().context,
  knowledgeDocuments:loadKnowledge().length,queued,processing,failed,worker:process.env.CCH_BACKGROUND_WORKER==='cron'?'request processing with scheduled recovery':'persistent Express process',externalDeliveryTested:false}});
}));
router.get('/admin/conversations',auth,handle(async(req,res)=>{
 const search=text(req.query.q,80),status=['open','closed'].includes(req.query.status)?req.query.status:undefined;
 const escaped=search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const filter={...(status?{status}:{}),...(search?{$or:[{name:{$regex:escaped,$options:'i'}},{email:{$regex:escaped,$options:'i'}},{phone:{$regex:escaped,$options:'i'}}]}:{})};
 const data=await Conversation.find(filter).sort({lastMessageAt:-1}).limit(100).lean(),g=await settings();
 res.json({success:true,data:data.map(c=>({...viewConversation(c,g),needsAttention:c.needsAttention||'',meetingRequest:c.meetingRequest||null}))});
}));
router.get('/admin/conversations/:id',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))return res.sendStatus(404);
 const c=await Conversation.findById(req.params.id);if(!c)return res.sendStatus(404);
 const g=await settings();await holdingMessage(c,g);const data=await chatData(c,g);
 data.conversation.needsAttention=c.needsAttention||'';data.conversation.meetingRequest=c.meetingRequest||null;
 await Conversation.updateOne({_id:c._id},{$set:{unreadAdmin:0}});res.json(data);
}));
router.post('/admin/conversations/:id/reply',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))return res.sendStatus(404);
 const msg=text(req.body?.text,1800);if(typeof req.body?.text!=='string'||!msg||req.body.text.length>1800)return res.status(422).json({success:false,message:'Enter a valid reply'});
 const supplied=req.body?.clientMessageId;
 if(supplied!==undefined&&(typeof supplied!=='string'||!/^[a-zA-Z0-9_-]{12,100}$/.test(supplied)))return res.status(422).json({success:false,message:'Invalid message reference'});
 const clientMessageId=supplied||crypto.randomUUID(),clientKey=`human:${req.params.id}:${clientMessageId}`;
 const repeated=async()=>{
  const prior=await Message.findOne({clientKey}).lean();
  if(!prior)return false;
  if(prior.text!==msg)res.status(409).json({success:false,message:'This message reference was already used for different text.'});
  else res.json({success:true,message:viewMessage(prior),duplicate:true});
  return true;
 };
 if(await repeated())return;
 const c=await Conversation.findByIdAndUpdate(req.params.id,{$set:{mode:'human',lastControlAt:new Date()}},{returnDocument:'after'});if(!c)return res.sendStatus(404);
 controlChanged(String(c._id));
 let m;
 try{m=await Message.create({conversation:c._id,role:'human',text:msg,clientKey,clientMessageId,expiresAt:c.expiresAt||new Date(Date.now()+90*86400000)});}
 catch(e){if(e.code===11000&&await repeated())return;throw e;}
 await Conversation.updateOne({_id:c._id},{$inc:{unreadVisitor:1},$set:{lastMessageAt:new Date(),holdingSentAt:null}});
 emit(c._id);res.json({success:true,message:viewMessage(m)});
}));
router.put('/admin/conversations/:id/handoff',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))return res.sendStatus(404);
 const mode=String(req.body?.mode||'');if(!['auto','human','ai'].includes(mode))return res.status(422).json({success:false,message:'Invalid handoff mode'});
 const c=await Conversation.findByIdAndUpdate(req.params.id,{$set:{mode,lastControlAt:new Date(),holdingSentAt:null,...(mode!=='human'?{needsAttention:''}:{})}},{returnDocument:'after'});if(!c)return res.sendStatus(404);
 controlChanged(String(c._id));const g=await settings();await append(c,'system',isHuman(c,g)?'Your conversation is with the team.':'The AI assistant is available again.');
 res.json({success:true,conversation:viewConversation(c,g)});
}));
router.get('/admin/events',auth,eventLimit,(req,res)=>sse(req,res,'all'));
router.get('/admin/notifications',auth,handle(async(req,res)=>res.json({success:true,data:await OwnerNotification.find().select('-detail').sort({createdAt:-1}).limit(50)})));
router.post('/admin/test-notification',auth,limiter(6,60000),handle(async(req,res)=>{
 const key=`test:${req.admin.id}:${Math.floor(Date.now()/10000)}`;
 await enqueueOwnerNotice('Test notification','Test notification from CoffeeCODEHub support admin',adminLink('?section=Support'),{trigger:'admin'},key);
 res.status(202).json({success:true,message:'Notifications queued. Check delivery logs after the notification worker runs.'});
}));
module.exports=router;
