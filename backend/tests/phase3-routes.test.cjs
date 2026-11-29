'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const {fixture}=require('../services/autopilot/simulation');
async function harness(overrides={}){
 const f=await fixture(),stack=[],auth=(req,res,next)=>next(),active=(req,res,next)=>next();
 const router={use(...handlers){stack.push({method:'USE',handlers});},get(url,...handlers){stack.push({method:'GET',url,handlers});},post(url,...handlers){stack.push({method:'POST',url,handlers});},put(url,...handlers){stack.push({method:'PUT',url,handlers});}};
 const filename=path.resolve(__dirname,'../routes/salesAgentRoutes.js'),native=createRequire(filename),module={exports:{}};
 const mock={express:{Router:()=>router},'express-rate-limit':()=>((req,res,next)=>next()),'../middleware/auth':auth,'../middleware/activeAdmin':active,'../models/SalesAutomation':f.db,'../models/SalesCompany':f.Company,'../models/Admin':{findById:()=>({lean:async()=>({role:'admin',isActive:true})})},'../services/autopilot/engine':{getEngine:()=>f.engine},'../services/salesWorkspace':{id:x=>{if(typeof x!=='string'||!x)throw new Error('Invalid fixture ID');return x;},services:async()=>[{slug:'web-development',title:'Website Development'}]}};
 const compiled=vm.runInThisContext('(function(require,module,exports){'+fs.readFileSync(filename,'utf8')+'\n})',{filename});compiled(x=>Object.hasOwn(overrides,x)?overrides[x]:Object.hasOwn(mock,x)?mock[x]:native(x),module,module.exports);
 async function run(method,url,request={}){const r=stack.find(x=>x.method===method&&x.url===url);assert.ok(r,`${method} ${url}`);const req={body:{},query:{},params:{},headers:{},admin:{id:'fixture-admin'},...request};const res={code:200,headers:{},headersSent:false,setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},type(s){this.typeValue=s;return this;},json(v){this.value=v;this.headersSent=true;return this;},send(v){this.value=v;this.headersSent=true;return this;},cookie(){},clearCookie(){}};await r.handlers.at(-1)(req,res);return res;}
 return {...f,stack,auth,active,run};
}
test('only OAuth callback and opt-out endpoints precede admin/auth checks',async()=>{const h=await harness(),i=h.stack.findIndex(x=>x.method==='USE'&&x.handlers.includes(h.auth));assert.ok(i>0);assert.ok(h.stack[i].handlers.includes(h.active));assert.deepEqual(h.stack.slice(0,i).filter(x=>x.url).map(x=>x.method+' '+x.url),['GET /oauth/callback','GET /unsubscribe','POST /unsubscribe']);assert.ok(h.stack.slice(i+1).some(x=>x.url==='/activate'));});
test('public unsubscribe GET is confirmation only and never mutates suppression',async()=>{const h=await harness(),r=await h.run('GET','/unsubscribe',{query:{t:'a'.repeat(64)}});assert.equal(r.code,200);assert.match(r.value,/<form method="post">/);assert.equal(h.db.Contact.rows[0].suppressedAt,undefined);});
test('one-click opt-out POST cancels queued delivery and suppresses company',async()=>{const h=await harness(),p=require('../services/autopilot/policy'),token='a'.repeat(64);await h.db.Thread.updateOne({_id:h.thread._id},{$set:{unsubHash:p.tokenHash(token)}});const r=await h.run('POST','/unsubscribe',{query:{t:token},body:{'List-Unsubscribe':'One-Click'}});assert.equal(r.code,200);assert.equal(h.db.Thread.rows[0].mode,'stopped');assert.equal(h.Company.rows[0].status,'do-not-contact');assert.equal(h.sent.length,0);});
test('unconfirmed opt-out POST is rejected',async()=>{const h=await harness(),r=await h.run('POST','/unsubscribe',{query:{t:'a'.repeat(64)}});assert.equal(r.code,400);assert.equal(h.db.Thread.rows[0].mode,'auto');});
test('OAuth callback fails closed before exchange when state/cookie are absent',async()=>{const h=await harness(),r=await h.run('GET','/oauth/callback',{query:{code:'fixture'}});assert.equal(r.code,400);assert.match(r.value.message,/binding/);});
test('OAuth callback cannot be reused or claimed without matching browser state',async()=>{const h=await harness(),r=await h.run('GET','/oauth/callback',{query:{state:'b'.repeat(64),code:'fixture'},headers:{cookie:'cch_sales_oauth='+'c'.repeat(64)}});assert.equal(r.code,400);assert.equal(h.db.Account.rows.length,1);});
test('owner pause requires explicit boolean confirmation',async()=>{const h=await harness();let r=await h.run('POST','/pause',{body:{confirm:'true'}});assert.equal(r.code,422);assert.equal(h.db.Settings.rows[0].paused,false);r=await h.run('POST','/pause',{body:{confirm:true}});assert.equal(r.code,200);assert.equal(h.db.Settings.rows[0].paused,true);});
test('settings stale revision cannot overwrite an approved policy',async()=>{const h=await harness(),r=await h.run('PUT','/settings',{body:{revision:0,dailyLimit:50}});assert.equal(r.code,409);assert.equal(h.db.Settings.rows[0].dailyLimit,10);});
test('publishing a settings change pauses automation and invalidates old campaign approval',async()=>{const h=await harness(),r=await h.run('PUT','/settings',{body:{revision:1,dailyLimit:5}});assert.equal(r.code,200);assert.equal(h.db.Settings.rows[0].paused,true);assert.equal(h.db.Settings.rows[0].policyConfirmed,false);assert.equal(h.db.Settings.rows[0].revision,2);});
test('no generic send endpoint lets a browser choose arbitrary recipients',async()=>{const h=await harness();assert.ok(!h.stack.some(r=>r.url==='/send'));assert.ok(!h.stack.some(r=>r.url==='/proxy'));});
test('contact public-listed basis is rejected, not interpreted as consent',async()=>{const h=await harness(),r=await h.run('POST','/contacts',{body:{confirm:true,companyId:h.company._id,email:'other@fixture.test',basis:'public-listed',verificationEvidence:'Fixture verified by owner',permissionEvidence:'Website contact page',verifyConfirmed:true,timezone:'UTC'}});assert.equal(r.code,422);assert.equal(h.db.Contact.rows.length,1);});
test('suppressed conversations cannot be handed back to auto',async()=>{const h=await harness();await h.engine.suppress(h.thread,'optout');const r=await h.run('POST','/threads/:id/auto',{params:{id:h.thread._id},body:{confirm:true}});assert.equal(r.code,409);});
test('website training and simulation remain behind authenticated routes',async()=>{const h=await harness(),authIndex=h.stack.findIndex(x=>x.handlers.includes(h.auth));for(const url of ['/simulate','/website/train'])assert.ok(h.stack.findIndex(x=>x.url===url)>authIndex);});
test('all mission commands and details require the existing active admin middleware',async()=>{
 const h=await harness(),authIndex=h.stack.findIndex(x=>x.handlers.includes(h.auth));
 for(const url of ['/command-center','/command/preview','/command/start','/missions/:id','/missions/:id/state'])assert.ok(h.stack.findIndex(x=>x.url===url)>authIndex,url);
});
test('mission start passes the authenticated owner, preserving request and preview identity',async()=>{
 const calls=[];const api={getController:()=>({startMission:async(body,admin)=>{calls.push({body,admin});return {_id:'m',status:'running'};}}),kick:()=>calls.push('kick')};
 const h=await harness({'../services/salesCommandCenter':api}),body={confirm:true,requestId:'fixture-request-123',fingerprint:'preview-id',plan:{goal:'fixture'}};
 const r=await h.run('POST','/command/start',{body});assert.equal(r.code,200);assert.deepEqual(calls[0],{body,admin:'fixture-admin'});assert.equal(calls[1],'kick');assert.equal(h.sent.length,0);
});

async function firstConnection({previousMail=false}={}){
 const mockGoogle={exchange:async()=>({email:'first@fixture.test',tokens:'sealed-fixture',scopes:[]})};
 const h=await harness({'../services/autopilot/google':mockGoogle});
 await h.db.Account.deleteOne({key:'google'});
 if(previousMail)await h.db.Thread.updateOne({_id:h.thread._id},{$set:{gmailThreadId:'gmail123'}});
 const state='a'.repeat(64),binding='b'.repeat(64),hash=require('../services/autopilot/policy').tokenHash;
 await h.db.OAuth.create({hash:hash(state),browserHash:hash(binding),admin:'fixture-admin',usedAt:null,expiresAt:new Date(Date.now()+60000)});
 return {h,response:await h.run('GET','/oauth/callback',{query:{state,code:'fixture'},headers:{cookie:'cch_sales_oauth='+binding}})};
}
test('first mailbox connection works after a staged enrollment and keeps the agent paused',async()=>{
 const {h,response}=await firstConnection();assert.equal(response.code,200);
 assert.equal(h.db.Account.rows[0].email,'first@fixture.test');
 assert.equal(h.db.Settings.rows[0].paused,true);
 assert.match(response.value,/Return to AI Sales settings/);
});
test('a legacy thread with mailbox activity still requires its original account',async()=>{
 const {h,response}=await firstConnection({previousMail:true});
 assert.equal(response.code,409);assert.equal(h.db.Account.rows.length,0);
});
test('a queued human reply must finish before automation can resume',async()=>{
 const h=await harness();await h.engine.handoff(h.thread,'Owner review.');
 await h.engine.queue(h.thread,{key:'human:'+h.thread._id,purpose:'human-reply',body:'Owner reply'});
 const response=await h.run('POST','/threads/:id/auto',{params:{id:h.thread._id},body:{confirm:true}});
 assert.equal(response.code,409);assert.equal(h.db.Thread.rows[0].mode,'human');
});
