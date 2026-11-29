'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=require('./load-mocked.cjs');
const {model}=require('./support-memory-store.cjs');

function fixture(){
 const notices=model({state:'queued',attempts:0,nextAttemptAt:new Date()},['dedupeKey']);
 const sent=[];
 const worker=load('services/ownerNotifications.js',{'../models/OwnerNotification':notices,'./emailService':{sendEmail:async message=>{sent.push(message);return {id:'local-capture'};}}});
 return {notices,sent,worker};
}
function env(changes,fn){return async()=>{const old={...process.env};try{Object.assign(process.env,changes);await fn();}finally{for(const k of Object.keys(process.env))if(!(k in old))delete process.env[k];Object.assign(process.env,old);}};}

test('a notification abandoned after provider transmission is held for receipt review, never resent',env({CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',NOTIFICATION_EMAIL:'owner@example.test'},async()=>{
 const f=fixture();
 await f.notices.create({event:'Old alert',summary:'Already attempted',channel:'email',state:'sending',attempts:1,lockedAt:new Date(Date.now()-180000)});
 await f.notices.create({event:'Fresh alert',summary:'Ready',channel:'email'});
 assert.equal(await f.worker.processNotifications(),1);
 assert.equal(f.sent.length,1);
 assert.equal(f.notices.rows[0].state,'ambiguous');
 assert.equal(f.notices.rows[0].attempts,1);
 assert.match(f.notices.rows[0].lastError,/provider/);
 await f.worker.processNotifications();
 assert.equal(f.sent.length,1);
}));

test('an active notification lease stays untouched',env({CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false'},async()=>{
 const f=fixture();await f.notices.create({event:'Active',summary:'In progress',channel:'email',state:'sending',lockedAt:new Date()});
 assert.equal(await f.worker.processNotifications(),0);assert.equal(f.notices.rows[0].state,'sending');assert.equal(f.sent.length,0);
}));

test('blocked notifications preserve their state and make no provider call',env({CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true'},async()=>{
 const f=fixture();await f.notices.create({event:'Hold',summary:'Test',channel:'email'});
 assert.equal(await f.worker.processNotifications(),0);assert.equal(f.notices.rows[0].state,'queued');assert.equal(f.sent.length,0);
}));

for(const provider of ['meta','twilio']){
 const config={CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',OWNER_WHATSAPP_PROVIDER:provider,WHATSAPP_NOTIFY_TO:'923000000000',WHATSAPP_API_VERSION:'v23.0',WHATSAPP_PHONE_NUMBER_ID:'123',WHATSAPP_ACCESS_TOKEN:'fixture-token',TWILIO_ACCOUNT_SID:'fixture-sid',TWILIO_AUTH_TOKEN:'fixture-token',TWILIO_WHATSAPP_FROM:'923000000001',TWILIO_CONTENT_SID:'fixture-content'};
 test(provider+' lost response is delivery-unknown',env(config,async()=>{
  const f=fixture();await assert.rejects(()=>f.worker.sendWhatsAppAlert({event:'Test',summary:'Test'},async()=>{throw new Error('network timeout');}),e=>e.ambiguous===true);
 }));
 test(provider+' accepted HTTP response without a receipt cannot be blindly retried',env(config,async()=>{
  const f=fixture();await assert.rejects(()=>f.worker.sendWhatsAppAlert({event:'Test',summary:'Test'},async()=>({ok:true,status:200,json:async()=>({})})),e=>e.ambiguous===true);
 }));
 test(provider+' definite client rejection remains distinguishable from uncertain delivery',env(config,async()=>{
  const f=fixture();await assert.rejects(()=>f.worker.sendWhatsAppAlert({event:'Test',summary:'Test'},async()=>({ok:false,status:400,json:async()=>({})})),e=>e.ambiguous===false);
 }));
}
