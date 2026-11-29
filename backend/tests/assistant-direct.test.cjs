// Route/service integration tests with an explicitly in-memory database double
// and fake provider. These do not claim real MongoDB or Meta delivery.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load-mocked.cjs');
const intake = require('../services/intakeService');
const wa = require('../services/whatsappService');
const hook = require('../services/whatsappWebhook');
const { hashToken } = require('../services/candidateAccess');
const id = '1'.repeat(24), token = 'a'.repeat(64);
const fields = { clientName:'Test Client',email:'client@example.com',phone:'+92 300 1234567',companyName:'Test Company',city:'Lahore, Pakistan',selectedService:'Web application',projectScopeDetails:'A responsive business application with a customer area and support chat.',estimatedBudget:'Not decided',timeline:'Two months',referenceLinks:'https://example.com',contactPreference:'WhatsApp' };
function router() { const routes=[];const r={routes,use(){}};for(const verb of ['get','post'])r[verb]=(path,...handlers)=>routes.push({verb,path,handlers});return r; }
function response(){return {statusCode:200,status(n){this.statusCode=n;return this;},json(body){this.body=body;return this;},set(){return this;},type(){return this;},send(body){this.body=body;return this;}};}
const request=(body={})=>({params:{id},headers:{'x-assistant-token':token},body});
function memory(initial={}) {
 const record={_id:id,sessionVersion:2,tokenHash:hashToken(token),expiresAt:new Date(Date.now()+86400000),fields:{...fields},messages:[{role:'user',content:'Private conversation'}],language:'en',mode:'guided',deliveryStatus:'draft',turns:0,...initial};
 const calls=[];let saves=0;
 record.save=async()=>{saves++;return record;};
 const matches=q=>{
  if(q.sessionVersion&&q.sessionVersion!==record.sessionVersion)return false;
  if(q.tokenHash&&q.tokenHash!==record.tokenHash)return false;
  if(q.expiresAt&&record.expiresAt<=q.expiresAt.$gt)return false;
  if(typeof q.deliveryStatus==='string'&&q.deliveryStatus!==record.deliveryStatus)return false;
  if(q.deliveryStatus?.$in&&!q.deliveryStatus.$in.includes(record.deliveryStatus))return false;
  if(q.$or?.some(x=>Object.hasOwn(x,'lockUntil'))&&record.lockUntil&&record.lockUntil>new Date())return false;
  return true;
 };
 const db={
  create:async x=>{Object.assign(record,x);return record;},
  findOne:async q=>{calls.push({method:'findOne',q});return matches(q)?record:null;},
  findById:async()=>record,
  findOneAndUpdate:async(q,u)=>{calls.push({method:'findOneAndUpdate',q,u});if(!matches(q))return null;Object.assign(record,u.$set||{});for(const k of Object.keys(u.$unset||{}))delete record[k];return record;},
  updateOne:async(q,u)=>{calls.push({method:'updateOne',q,u});Object.assign(record,u.$set||{});for(const k of Object.keys(u.$unset||{}))delete record[k];return {modifiedCount:1};},
 };
 return {record,db,calls,saves:()=>saves};
}
function setup({initial={},configured=true,sender=async()=>({id:'wamid.test',status:'accepted'}),ai=false}={}) {
 const m=memory(initial),r=router(),sends=[];
 const provider={whatsappConfig:()=>({ready:configured,recipient:'923114909975'}),manualLink:wa.manualLink,sendInquiry:async payload=>{sends.push(payload);return sender(payload,m);}};
 const delivery=load('services/assistantDelivery.js',{'../models/IntakeSession':m.db,'./whatsappService':provider});
 load('routes/assistantRoutes.js',{express:{Router:()=>r},'express-rate-limit':()=>()=>{},'../models/IntakeSession':m.db,'../services/intakeService':{...intake,aiConfigured:()=>ai},'../services/whatsappService':provider,'../services/assistantDelivery':delivery});
 return {...m,r,delivery,sends,h:(verb,p)=>r.routes.find(x=>x.verb===verb&&x.path===p).handlers.at(-1)};
}
test('chat creation requires consent, stores only a token hash and marks the direct-delivery session version',async()=>{
 const x=setup({initial:{fields:{}}});let res=response();await x.h('post','/sessions')(request(),res);assert.equal(res.statusCode,400);
 res=response();await x.h('post','/sessions')(request({privacyConsent:true,language:'roman-urdu'}),res);
 assert.equal(res.statusCode,201);assert.equal(x.record.sessionVersion,2);assert.notEqual(x.record.tokenHash,res.body.accessToken);assert.equal(res.body.data.tokenHash,undefined);assert.equal(res.body.data.language,'roman-urdu');
});
test('AI requires explicit processing consent in addition to configured keys',async()=>{const x=setup({ai:true});const res=response();await x.h('post','/sessions')(request({privacyConsent:true,aiConsent:false}),res);assert.equal(x.record.aiConsent,false);assert.equal(x.record.mode,'guided');});
test('missing, expired, and prior-version access cannot read a private chat',async()=>{
 for(const [initial,headers]of [[{},{}],[{expiresAt:new Date(0)},request().headers],[{sessionVersion:1},request().headers]]){const x=setup({initial});const res=response();await x.h('get','/sessions/:id')({...request(),headers},res);assert.equal(res.statusCode,401);assert.equal(res.body.data,undefined);}
});
test('final WhatsApp send requires explicit confirmation and valid complete fields',async()=>{
 for(const body of [{consent:false,fields},{consent:true,fields:{...fields,email:'invalid'}}]){const x=setup();const res=response();await x.h('post','/sessions/:id/submit')(request(body),res);assert.equal(res.statusCode,400);assert.equal(x.sends.length,0);}
});
test('confirmed details are sent during the request, all fields included, without a CRM lead',async()=>{
 const x=setup();const res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields,recipient:'attacker'}),res);
 assert.equal(res.statusCode,202);assert.equal(x.sends.length,1);const p=x.sends[0];for(const [k,v]of Object.entries(fields))assert.equal(p[k],v);
 assert.equal(p.formData.city,fields.city);assert.equal(p.messages,undefined);assert.equal(res.body.receipt.recipient,'923114909975');assert.equal(res.body.receipt.status,'accepted');
 assert.deepEqual(x.record.fields,{});assert.deepEqual(x.record.messages,[]);assert.equal(res.body.receipt.whatsappUrl,undefined);
 const route=fs.readFileSync(path.resolve(__dirname,'../routes/assistantRoutes.js'),'utf8');assert.ok(!/require\(['"].*\/Lead['"]/.test(route));
});
test('provider is called only after a durable processing marker',async()=>{
 const x=setup({sender:async(p,m)=>{assert.equal(m.record.deliveryStatus,'processing');assert.ok(m.saves()>0);return{id:'wamid.durable'};}});
 await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),response());
});
test('database save failure prevents an untracked provider send',async()=>{const x=setup();x.record.save=async()=>{throw Error('offline');};const res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(x.sends.length,0);assert.equal(res.statusCode,500);});
test('repeated successful submissions return the same receipt without sending again',async()=>{
 const x=setup();const a=response(),b=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),a);await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),b);assert.equal(x.sends.length,1);assert.equal(a.body.receipt.requestId,b.body.receipt.requestId);
});
test('overlapping requests cannot both acquire the database-backed send lock',async()=>{
 const x=setup({sender:async()=>{await new Promise(r=>setTimeout(r,10));return{id:'wamid.once'};}});const a=response(),b=response();await Promise.all([x.h('post','/sessions/:id/submit')(request({consent:true,fields}),a),x.h('post','/sessions/:id/submit')(request({consent:true,fields}),b)]);assert.equal(x.sends.length,1);assert.deepEqual([a.statusCode,b.statusCode].sort(),[202,409]);
});
test('missing configuration returns an honest 503 and explicit manual option, never saved-to-admin success',async()=>{
 const x=setup({configured:false});const res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(res.statusCode,503);assert.equal(res.body.success,false);assert.equal(res.body.receipt.status,'unconfigured');assert.equal(x.sends.length,0);assert.ok(res.body.receipt.whatsappUrl.includes('923114909975'));
});
test('confirmed provider rejection can be retried only explicitly',async()=>{
 let attempts=0;const x=setup({sender:async()=>{if(++attempts===1)throw Error('Rejected');return{id:'wamid.retry'};}});
 let res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(res.statusCode,502);assert.equal(res.body.receipt.canRetry,true);
 res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(res.statusCode,409);assert.equal(attempts,1);
 res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields,retry:true}),res);assert.equal(res.statusCode,202);assert.equal(attempts,2);
});
test('ambiguous provider timeout never automatically resends, even if retry is requested',async()=>{
 const x=setup({sender:async()=>{throw Object.assign(Error('No response'),{ambiguous:true});}});let res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(res.body.receipt.status,'unknown');assert.equal(res.body.receipt.canRetry,false);assert.equal(res.body.receipt.whatsappUrl,undefined);
 res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields,retry:true}),res);assert.equal(res.statusCode,409);assert.equal(x.sends.length,1);
});
test('interrupted processing becomes unknown after the grace period, not queued',async()=>{
 const x=setup({initial:{deliveryStatus:'processing',deliveryStartedAt:new Date(Date.now()-61000),requestId:'CCH-20261030-ABCDEF123456'}});const res=response();await x.h('get','/sessions/:id')(request(),res);assert.equal(res.body.receipt.status,'unknown');assert.equal(x.sends.length,0);
});
test('an earlier signed delivered receipt is not overwritten by a later accepted HTTP response',async()=>{
 const x=setup({sender:async(p,m)=>{m.record.deliveryStatus='delivered';m.record.fields={};m.record.messages=[];return{id:'wamid.fast'};}});const res=response();await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),res);assert.equal(res.body.receipt.status,'delivered');
});
test('direct-delivery API exposes no admin inbox, list, export or privileged retry route',()=>{const x=setup();assert.ok(x.r.routes.every(x=>!x.path.includes('admin')));});
test('a successful AI extraction with no facts does not store a greeting as a client name',async()=>{
 const result=await intake.advance({},'Hello','en',{useAI:true,fetcher:async()=>({ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:'{}'}]}]})})});assert.deepEqual(result.fields,{});assert.equal(result.mode,'ai');assert.match(result.reply,/name/);
});
test('signed webhooks reject missing, malformed and altered-body signatures',()=>{
 const body=Buffer.from('{"event":"test"}'),secret='unit-test-secret';const sig='sha256='+crypto.createHmac('sha256',secret).update(body).digest('hex');
 assert.equal(hook.validSignature(body,sig,secret),true);for(const [b,s,k]of [[body,'',secret],[body,'sha256=no',secret],[Buffer.from('{}'),sig,secret],[body,sig,''],[null,sig,secret]])assert.equal(hook.validSignature(b,s,k),false);
 assert.equal(hook.verifyToken('match','match'),true);assert.equal(hook.verifyToken('different','match'),false);assert.equal(hook.verifyToken(undefined,'match'),false);
});
test('out-of-order webhook statuses cannot downgrade delivered or read',()=>{assert.ok(!hook.previousStates('sent').includes('delivered'));assert.ok(!hook.previousStates('failed').includes('read'));assert.ok(hook.previousStates('read').includes('delivered'));assert.deepEqual(hook.previousStates('unknown'),[]);});
test('verified delivery webhook updates metadata only and clears temporary inquiry content',async()=>{
 const r=router(),updates=[];load('routes/whatsappWebhookRoutes.js',{express:{Router:()=>r},'../models/IntakeSession':{findOneAndUpdate:async(q,u)=>updates.push({q,u})}});
 const old={secret:process.env.WHATSAPP_APP_SECRET,phone:process.env.WHATSAPP_PHONE_NUMBER_ID};process.env.WHATSAPP_APP_SECRET='test-only';process.env.WHATSAPP_PHONE_NUMBER_ID='12345';
 try {const body={object:'whatsapp_business_account',entry:[{changes:[{value:{metadata:{phone_number_id:'12345'},statuses:[{id:'wamid.test',status:'delivered',recipient_id:'923114909975',biz_opaque_callback_data:'CCH-20261030-ABCDEF123456:ABCDEF1234567890'}]}}]}]};const rawBody=Buffer.from(JSON.stringify(body));const signature='sha256='+crypto.createHmac('sha256','test-only').update(rawBody).digest('hex');const res=response();await r.routes.find(x=>x.verb==='post').handlers[0]({body,rawBody,headers:{'x-hub-signature-256':signature}},res);assert.equal(res.statusCode,200);assert.equal(updates.length,1);assert.equal(updates[0].u.$set.deliveryStatus,'delivered');assert.deepEqual(updates[0].u.$set.fields,{});assert.deepEqual(updates[0].u.$set.messages,[]);assert.equal(updates[0].q.deliveryRecipient,'923114909975');assert.equal(updates[0].q.$or[1].deliveryAttemptId,'CCH-20261030-ABCDEF123456:ABCDEF1234567890');}
 finally {for(const[k,v]of [['WHATSAPP_APP_SECRET',old.secret],['WHATSAPP_PHONE_NUMBER_ID',old.phone]])if(v===undefined)delete process.env[k];else process.env[k]=v;}
});

test('a confirmed failure retry has a new provider correlation ID, not the old message ID',async()=>{
 let attempt=0;const x=setup({sender:async(p,m)=>{assert.equal(m.record.deliveryMessageId,undefined);if(++attempt===1)throw Error('Rejected');return {id:'wamid.second'};}});
 await x.h('post','/sessions/:id/submit')(request({consent:true,fields}),response());const first=x.record.deliveryAttemptId;x.record.deliveryMessageId='wamid.first';
 await x.h('post','/sessions/:id/submit')(request({consent:true,fields,retry:true}),response());assert.notEqual(x.record.deliveryAttemptId,first);assert.notEqual(x.sends[0].callbackData,x.sends[1].callbackData);assert.equal(x.record.deliveryMessageId,'wamid.second');
});
test('webhook early-event matching is attempt-specific, never based on the reusable public reference',()=>{const s=fs.readFileSync(path.resolve(__dirname,'../routes/whatsappWebhookRoutes.js'),'utf8');assert.match(s,/deliveryAttemptId: event.biz_opaque_callback_data/);assert.ok(!s.includes('requestId: event.biz_opaque_callback_data'));});
