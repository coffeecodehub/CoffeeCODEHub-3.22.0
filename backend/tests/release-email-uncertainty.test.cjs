'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=require('./load-mocked.cjs'),{model}=require('./support-memory-store.cjs');
function env(changes,fn){return async()=>{const before={...process.env};try{Object.assign(process.env,{CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',RESEND_API_KEY:'',SMTP_HOST:'smtp.fixture.invalid',SMTP_USER:'fixture',SMTP_PASS:'fixture-secret',EMAIL_FROM:'CoffeeCODEHub <sender@fixture.invalid>',NOTIFICATION_EMAIL:'owner@fixture.invalid'},changes);await fn();}finally{for(const k of Object.keys(process.env))if(!(k in before))delete process.env[k];Object.assign(process.env,before);}};}
const message={to:'recipient@fixture.invalid',subject:'Local transport fixture',text:'No real email is sent.'};
function smtp(send){return load('services/emailService.js',{resend:{Resend:class{}},nodemailer:{createTransport:()=>({sendMail:send})}});}
function resend(send){return load('services/emailService.js',{resend:{Resend:class{constructor(){this.emails={send};}}},nodemailer:{createTransport(){throw new Error('Unexpected SMTP fallback');}}});}
for(const [name,details,ambiguous] of [
 ['DATA connection reset',{code:'ESOCKET',originalCode:'ECONNRESET',command:'DATA'},true],
 ['post-DATA socket timeout labelled CONN',{code:'ETIMEDOUT',command:'CONN',timeoutType:'SOCKET_TIMEOUT'},true],
 ['unclassified lost response',{},true],
 ['explicit DATA 451 rejection',{code:'EMESSAGE',command:'DATA',responseCode:451},false],
 ['explicit DATA 550 rejection',{code:'EMESSAGE',command:'DATA',responseCode:550},false],
 ['authentication failure',{code:'EAUTH',command:'AUTH PLAIN'},false],
 ['DNS lookup failure',{code:'EDNS'},false],
 ['connection refused',{code:'ESOCKET',originalCode:'ECONNREFUSED',command:'CONN'},false],
 ['connection timeout',{code:'ETIMEDOUT',timeoutType:'CONNECT_TIMEOUT'},false],
 ['greeting timeout',{code:'ETIMEDOUT',timeoutType:'GREETING_TIMEOUT'},false]
])test('SMTP '+name+' has the correct retry classification',env({},async()=>{
 const service=smtp(async()=>{throw Object.assign(new Error('Untrusted server content fixture-secret'),details);});
 await assert.rejects(service.sendEmail(message),e=>{assert.equal(e.ambiguous,ambiguous);assert.doesNotMatch(e.message,/fixture-secret/);return true;});
}));
test('SMTP acceptance without a message ID is uncertain',env({},async()=>{
 await assert.rejects(smtp(async()=>({accepted:[message.to]})).sendEmail(message),e=>e.ambiguous===true);
}));
test('SMTP acceptance retains the exact provider receipt',env({},async()=>{
 assert.deepEqual(await smtp(async()=>({accepted:[message.to],messageId:'<receipt@fixture.invalid>'})).sendEmail(message),{id:'<receipt@fixture.invalid>',provider:'smtp'});
}));
for(const [name,result,ambiguous] of [
 ['server 503',{error:{statusCode:503,message:'fixture-secret'}},true],
 ['HTTP 2xx without receipt',{data:{}},true],
 ['unknown SDK network failure',{error:{statusCode:null,name:'application_error',message:'fixture-secret'}},true],
 ['rate limit 429',{error:{statusCode:429,message:'fixture-secret'}},false],
 ['validation 422',{error:{statusCode:422,message:'fixture-secret'}},false]
])test('Resend '+name+' has the correct retry classification',env({RESEND_API_KEY:'fixture-key'},async()=>{
 const service=resend(async(_payload,options)=>{assert.ok(options.signal);return result;});
 await assert.rejects(service.sendEmail(message),e=>{assert.equal(e.ambiguous,ambiguous);assert.doesNotMatch(e.message,/fixture-secret/);return true;});
}));
test('Resend thrown timeout is uncertain',env({RESEND_API_KEY:'fixture-key'},async()=>{
 await assert.rejects(resend(async()=>{throw new Error('Lost response');}).sendEmail(message),e=>e.ambiguous===true);
}));
test('Resend acceptance retains its exact provider receipt',env({RESEND_API_KEY:'fixture-key'},async()=>{
 assert.deepEqual(await resend(async()=>({data:{id:'fixture-resend-id'}})).sendEmail(message),{id:'fixture-resend-id',provider:'resend'});
}));
test('owner notification does not retry an SMTP send with an unknown accepted outcome',env({},async()=>{
 let calls=0;const email=smtp(async()=>{calls++;throw Object.assign(new Error('Lost DATA receipt'),{code:'ETIMEDOUT',timeoutType:'SOCKET_TIMEOUT',command:'CONN'});});
 const N=model({state:'queued',attempts:0,nextAttemptAt:new Date()},['dedupeKey']);
 const worker=load('services/ownerNotifications.js',{'../models/OwnerNotification':N,'./emailService':email});
 await N.create({event:'Project inquiry',summary:'Fixture alert',channel:'email',detail:{}});
 await worker.processNotifications();await worker.processNotifications();
 assert.equal(calls,1);assert.equal(N.rows[0].state,'ambiguous');assert.equal(N.rows[0].attempts,1);
}));
