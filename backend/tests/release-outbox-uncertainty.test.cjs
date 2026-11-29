'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const load=require('./load-mocked.cjs'),{model}=require('./support-memory-store.cjs');
function env(fn){return async()=>{const before={...process.env};try{process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS='false';process.env.JWT_SECRET='LOCAL-FIXTURE-ONLY-not-a-live-secret';await fn();}finally{for(const k of Object.keys(process.env))if(!(k in before))delete process.env[k];Object.assign(process.env,before);}};}
async function fixture(send=async()=>({id:'fixture-receipt',provider:'fixture'})){
 const Jobs=model({kind:'application',status:'queued',attempts:0,nextAttemptAt:new Date()}),Applications=model(),calls=[];
 const app=await Applications.create({email:'recipient@fixture.invalid',accessTokenHash:'fixture-hash',assignedTest:{emailStatus:'queued'}});
 const svc=load('services/emailOutbox.js',{'../models/EmailJob':Jobs,'../models/TeamApplication':Applications,'../models/PortalRecovery':{findOne:async()=>({})},'./candidateAccess':{verifyAccess:()=>true},'./emailService':{sendApplicationEmail:async(...v)=>{calls.push(v);return send(...v);},sendPortalRecoveryEmail:async(...v)=>{calls.push(v);return send(...v);}}});
 async function enqueue(kind='application',extra={}){return Jobs.create({applicationId:app._id,kind,payload:svc.seal({email:app.email,url:'https://example.invalid/application#private',token:'fixture-token',recoveryId:'fixture-recovery'}),...extra});}
 return {Jobs,Applications,app,svc,calls,enqueue};
}
for(const kind of ['application','portal-recovery'])test(kind+' delivery with unknown receipt is held and never automatically retried',env(async()=>{
 const f=await fixture(async()=>{throw Object.assign(new Error('Unknown transmission outcome'),{ambiguous:true});});await f.enqueue(kind);
 await f.svc.tick();await f.svc.tick();assert.equal(f.calls.length,1);assert.equal(f.Jobs.rows[0].status,'ambiguous');assert.equal(f.Jobs.rows[0].attempts,1);
 assert.match(f.Jobs.rows[0].lastError,/uncertain/);
 if(kind==='application'){assert.equal(f.Applications.rows[0]['assignedTest.emailStatus'],'failed');assert.match(f.Applications.rows[0]['assignedTest.emailError'],/provider logs/);}
}));
for(const kind of ['application','portal-recovery'])test(kind+' abandoned sending lease is held without a second transmission',env(async()=>{
 const f=await fixture();await f.enqueue(kind,{status:'sending',lockedAt:new Date(Date.now()-180000),attempts:1});
 await f.svc.tick();await f.svc.tick();assert.equal(f.calls.length,0);assert.equal(f.Jobs.rows[0].status,'ambiguous');assert.equal(f.Jobs.rows[0].attempts,1);
}));
test('an active assessment email lease is not reclaimed',env(async()=>{
 const f=await fixture();await f.enqueue('application',{status:'sending',lockedAt:new Date(),attempts:1});
 await f.svc.tick();assert.equal(f.calls.length,0);assert.equal(f.Jobs.rows[0].status,'sending');
}));
test('definite rejection remains eligible for bounded delayed retry',env(async()=>{
 let n=0;const f=await fixture(async()=>{if(++n===1)throw Object.assign(new Error('SMTP explicitly rejected this attempt'),{ambiguous:false});return {id:'second-receipt',provider:'fixture'};});await f.enqueue();
 await f.svc.tick();assert.equal(f.Jobs.rows[0].status,'queued');assert.ok(+f.Jobs.rows[0].nextAttemptAt>Date.now());
 f.Jobs.rows[0].nextAttemptAt=new Date(0);await f.svc.tick();assert.equal(f.calls.length,2);assert.equal(f.Jobs.rows[0].status,'sent');assert.equal(f.Jobs.rows[0].providerId,'second-receipt');
}));
test('successful assessment delivery saves the provider receipt and clears the encrypted access payload',env(async()=>{
 const f=await fixture();await f.enqueue();await f.svc.tick();
 assert.equal(f.Jobs.rows[0].status,'sent');assert.equal(f.Jobs.rows[0].providerId,'fixture-receipt');assert.equal(f.Jobs.rows[0].payload,'');
 assert.equal(f.Applications.rows[0]['assignedTest.emailStatus'],'sent');
}));
test('missing provider receipt is not recorded as a successful delivery',env(async()=>{
 const f=await fixture(async()=>undefined);await f.enqueue();await f.svc.tick();await f.svc.tick();
 assert.equal(f.Jobs.rows[0].status,'ambiguous');assert.equal(f.calls.length,1);
}));
test('outbox persistence failure after acceptance cannot cause an automatic duplicate',env(async()=>{
 const f=await fixture();await f.enqueue();const original=f.Jobs.findOneAndUpdate;
 f.Jobs.findOneAndUpdate=(q,u,o)=>{const result=original(q,u,o);if(q.status!=='queued')return result;return {select:async()=>{const job=await result;let calls=0;const save=job.save.bind(job);job.save=async()=>{if(++calls===1)throw new Error('Fictional database write lost');return save();};return job;}};};
 await f.svc.tick();f.Jobs.findOneAndUpdate=original;await f.svc.tick();
 assert.equal(f.calls.length,1);assert.equal(f.Jobs.rows[0].status,'ambiguous');assert.equal(f.Jobs.rows[0].providerId,'fixture-receipt');
}));
