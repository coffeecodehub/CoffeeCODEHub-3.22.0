'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const express=require('express');
const load=require('./load-mocked.cjs');
const {model}=require('./support-memory-store.cjs');
const {compileWebsiteSources}=require('../services/websiteSources');
const {answerWebsiteQuestion}=require('../services/websiteAssistant');
const {wantsHuman}=require('../services/supportDialogue');
const documents=compileWebsiteSources();
const ask=(q,docs=documents)=>answerWebsiteQuestion(q,[],{documents:docs,knowledgeOnly:true});

function fixture(answer=async()=>({text:'Saved reply',mode:'website-extract'})){
 const C=model({mode:'auto',status:'open',turns:0,unreadAdmin:0,unreadVisitor:0});
 const M=model({replyState:'none',replyAttempts:0,noticeState:'none'},['clientKey','replyFor']);
 const S=model({key:'support',humanAvailable:false});
 const handoff=load('services/supportHandoff.js',{'../models/SupportSettings':S,'../models/SupportConversation':C,'../models/SupportMessage':M});
 const queue=load('services/supportReplyQueue.js',{'../models/SupportConversation':C,'../models/SupportMessage':M,'./supportHandoff':handoff,'./supportModel':{replyFromSupport:answer,ollamaConfig:()=>({timeout:1000})}});
 const router=load('routes/supportRoutes.js',{
  '../models/SupportConversation':C,'../models/SupportMessage':M,'../models/SupportSettings':S,'../models/OwnerNotification':model(),
  '../services/supportHandoff':handoff,'../services/supportReplyQueue':{...queue,kick(){}},'../services/supportNotices':{kick(){}},
  '../services/supportLead':{contactPayload:require('../services/supportLead').contactPayload,saveSupportLead:async()=>{},updateSupportLead:async()=>{}},
  '../middleware/auth':(req,res,next)=>{if(req.headers.authorization!=='Bearer admin-fixture')return res.status(401).json({success:false});req.admin={id:'fixture'};next();}
 });
 const app=express();app.use(express.json());app.use('/api/support',router);app.use((e,req,res,next)=>res.status(500).json({error:e.message}));
 return {C,M,S,handoff,queue,app};
}
async function serve(t,f){
 const server=f.app.listen(0,'127.0.0.1');await once(server,'listening');
 t.after(()=>{server.closeAllConnections();server.close();f.queue.stop();});
 return async(path,body,admin=true)=>{
  const r=await fetch(`http://127.0.0.1:${server.address().port}/api/support${path}`,{method:'POST',headers:{'Content-Type':'application/json',...(admin?{Authorization:'Bearer admin-fixture'}:{})},body:JSON.stringify(body)});
  return {status:r.status,body:await r.json()};
 };
}

test('normal greetings, thanks and goodbye do not become unknown company facts',async()=>{
 for(const q of ['aoa','good morning','Hi, how are you?','Thanks','thank you so much','shukriya','Allah hafiz']){
  const r=await ask(q);assert.ok(['greeting','acknowledgement'].includes(r.intent),q);assert.deepEqual(r.sources,[]);assert.doesNotMatch(r.text,/could not find/i);
 }
});
test('a general project enquiry uses the actual company discovery text',async()=>{
 for(const q of ['How can I start a project?','hello i want to discuss my project']){
  const r=await ask(q);assert.equal(r.intent,'project-discovery');assert.match(r.text,/what would you like to build/i);
  assert.ok(r.sources.every(s=>s.url==='/about'));assert.doesNotMatch(r.text,/SEO.*one-time|competitors/i);
 }
});
test('unsupported hours, certifications and policy details cannot use an unrelated service excerpt',async()=>{
 for(const q of ['Do you offer support on Sundays?','Are you open 24/7?','We need banking software with SOC 2 certification','Are your developers certified?','What is your refund policy?']){
  const r=await ask(q);assert.equal(r.intent,'unknown',q);assert.deepEqual(r.sources,[],q);
 }
 const doc={id:'policy',title:'Sunday support hours',text:'Sunday support is available by prior agreement only.',url:'/about',kind:'faq'};
 const approved=await ask('Do you offer support on Sundays?',[...documents,doc]);assert.equal(approved.sources[0].id,'policy');assert.match(approved.text,/prior agreement/);
});
test('payment integration question uses published integration evidence',async()=>{
 const r=await ask('Can you do payment gateway integration?');assert.ok(r.sources.length);assert.match(r.text,/payment|checkout/i);
 assert.ok(r.sources.every(s=>documents.find(d=>d.id===s.id)&&/payment|checkout/i.test(documents.find(d=>d.id===s.id).text)));
});
test('direct sales/support team requests hand off while product chat features do not',async()=>{
 for(const q of ['Need someone from team','I want to talk to sales','Can I speak with your support team?']){
  assert.equal(wantsHuman(q),true,q);assert.equal((await ask(q)).action,'human-handoff');
 }
 for(const q of ['I do not want to talk to sales','My website allows customers to talk to sales','I need an app where users can chat with a human'])assert.equal(wantsHuman(q),false,q);
});
test('lost-response retries of a human admin reply produce one message and unread count',async t=>{
 const f=fixture(),call=await serve(t,f),c=await f.C.create({email:'fixture@example.test'});
 const path=`/admin/conversations/${c._id}/reply`,body={text:'The team can review your scope here.',clientMessageId:'human_message_retry_0001'};
 const first=await call(path,body);assert.equal(first.status,200);assert.equal(first.body.message.clientMessageId,body.clientMessageId);
 const again=await call(path,body);assert.equal(again.status,200);assert.equal(again.body.duplicate,true);assert.equal(again.body.message.id,first.body.message.id);
 assert.equal(f.M.rows.filter(m=>m.role==='human').length,1);assert.equal(f.C.rows[0].unreadVisitor,1);assert.equal(f.C.rows[0].mode,'human');
 assert.equal((await call(path,{...body,text:'Different text'})).status,409);
 assert.equal((await call(path,{...body,clientMessageId:'bad'})).status,422);
 assert.equal((await call(path,body,false)).status,401);
});
test('concurrent admin reply retries remain idempotent and keys are conversation scoped',async t=>{
 const f=fixture(),call=await serve(t,f),a=await f.C.create({}),b=await f.C.create({});
 const body={text:'Human reply',clientMessageId:'concurrent_human_reply_01'};
 const all=await Promise.all(Array.from({length:4},()=>call(`/admin/conversations/${a._id}/reply`,body)));
 assert.ok(all.every(r=>r.status===200));assert.equal(f.M.rows.length,1);assert.equal(f.C.rows[0].unreadVisitor,1);
 assert.equal((await call(`/admin/conversations/${b._id}/reply`,body)).status,200);assert.equal(f.M.rows.length,2);
});
test('exhausted answer retries save a single visible notice and hand off to the team',async()=>{
 const f=fixture(async()=>{throw Error('Inference fixture failed');}),c=await f.C.create({});
 const m=await f.M.create({conversation:c._id,role:'visitor',text:'Please explain the project process',replyState:'queued'});
 await f.queue.processReplies({limit:3});
 const failed=f.M.rows.find(x=>x._id===m._id);assert.equal(failed.replyState,'failed');assert.equal(failed.replyAttempts,3);
 const notices=f.M.rows.filter(x=>String(x.replyFor)===String(m._id));assert.equal(notices.length,1);assert.equal(notices[0].role,'system');assert.match(notices[0].text,/message is saved/);assert.doesNotMatch(notices[0].text,/Inference fixture/);
 assert.equal(f.C.rows[0].mode,'human');assert.match(f.C.rows[0].needsAttention,/could not answer/);
 await f.M.updateOne({_id:m._id},{$set:{replyState:'queued'}});await f.queue.processReplies();
 assert.equal(f.M.rows.filter(x=>String(x.replyFor)===String(m._id)).length,1);assert.equal(f.C.rows[0].unreadAdmin,1);
 f.queue.stop();
});
