
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createBridge,publicStatus,cleanResponse,config,READ_PATHS,MAX_BYTES} = require('../services/salesBridge');
const TOKEN = 'A'.repeat(43);
const env = {CCH_SALES_ENABLED:'true',CCH_SELLBIRD_AGENT_TOKEN:TOKEN,CCH_SELLBIRD_URL:'http://127.0.0.1:5555'};
const json = value => new Response(JSON.stringify(value),{headers:{'content-type':'application/json'}});

test('sales: default disabled; no fake connected or sending state',()=>{
 const s=publicStatus({});assert.equal(s.ready,false);assert.equal(s.connected,null);assert.equal(s.upstreamSendingState,'unknown');assert.equal(s.sendingAvailable,false);
});
test('sales: exact true enables, not truthy strings',()=>{
 for(const value of ['1','yes','TRUE','false'])assert.equal(publicStatus({...env,CCH_SALES_ENABLED:value}).enabled,false);
});
test('sales: disabled connector performs zero network calls',async()=>{
 let n=0;const b=createBridge({env:{},fetchImpl:()=>{n++;}});
 await assert.rejects(b.read('today'),e=>e.code==='DISABLED');assert.equal(n,0);
});
test('sales: missing token fails closed',async()=>{
 const b=createBridge({env:{CCH_SALES_ENABLED:'true'},fetchImpl:()=>assert.fail('must not fetch')});
 await assert.rejects(b.read('stats'),e=>e.code==='NOT_CONFIGURED');
});
for(const url of ['https://example.com','http://localhost:5555','http://169.254.169.254','http://192.168.1.2','file:///etc/passwd','http://127.0.0.1:5555/a','http://127.0.0.1:5555/?token=x','http://127.0.0.1:5555/#x','http://user:secret@127.0.0.1:5555']){
 test(`sales: rejects non-origin or non-loopback target ${url}`,()=>assert.throws(()=>config({...env,CCH_SELLBIRD_URL:url}),e=>e.code==='INVALID_URL'));
}
test('sales: IPv6 literal supported',()=>assert.equal(config({...env,CCH_SELLBIRD_URL:'http://[::1]:5555'}).origin,'http://[::1]:5555'));
test('sales: invalid token is not reflected in error/status',()=>{
 const s=publicStatus({...env,CCH_SELLBIRD_AGENT_TOKEN:'secret-invalid'});assert.equal(s.ready,false);assert.equal(JSON.stringify(s).includes('secret-invalid'),false);
});
test('sales: public status never contains valid token or private origin',()=>{
 const s=JSON.stringify(publicStatus(env));assert.equal(s.includes(TOKEN),false);assert.equal(s.includes('127.0.0.1'),false);
});
test('sales: only enumerated GET resources are available',async()=>{
 const calls=[];const b=createBridge({env,fetchImpl:async(u,o)=>{calls.push([u,o]);return json({ok:true});}});
 for(const resource of Object.keys(READ_PATHS))await b.read(resource);
 assert.equal(calls.length,8);
 for(const [u,o]of calls){assert.ok(u.startsWith('http://127.0.0.1:5555/api/'));assert.equal(o.method,'GET');assert.equal(o.redirect,'error');assert.equal(o.cache,'no-store');assert.equal(o.headers.Authorization,`Bearer ${TOKEN}`);assert.equal(o.body,undefined);}
});
test('sales: arbitrary/prototype/send/approval resources refused before fetch',()=>{
 const b=createBridge({env,fetchImpl:()=>assert.fail('must not fetch')});
 for(const resource of ['__proto__','constructor','../sending/resume','https://evil.test','approve','send','inboxes','settings'])assert.throws(()=>b.read(resource),e=>e.code==='NOT_ALLOWED');
});
test('sales: no public send, resume, approve or generic request method',()=>{
 const b=createBridge({env});assert.deepEqual(Object.keys(b).sort(),['company','pause','read','status']);assert.ok(Object.isFrozen(b));
});
test('sales: company detail paths are bounded and read-only',async()=>{
 const calls=[];const b=createBridge({env,fetchImpl:async(u,o)=>{calls.push([u,o]);return json({observations:[]});}});
 await b.company('company_123','profile');await b.company('12','contacts');
 assert.equal(calls[0][0],'http://127.0.0.1:5555/api/companies/company_123/profile');assert.ok(calls.every(([,o])=>o.method==='GET'));
 for(const id of ['','../send','x/y','%2f','id?token=1','a'.repeat(129)])assert.throws(()=>b.company(id,'profile'));
 assert.throws(()=>b.company('12','delete'));assert.throws(()=>b.company('12','../../settings'));
});
test('sales: pause requires actual boolean confirmation',()=>{
 const b=createBridge({env,fetchImpl:()=>assert.fail('must not fetch')});for(const value of [false,undefined,1,'true',{}])assert.throws(()=>b.pause(value),e=>e.code==='CONFIRMATION_REQUIRED');
});
test('sales: only mutation is explicit pause with an empty JSON body',async()=>{
 let called;const b=createBridge({env,fetchImpl:async(u,o)=>{called=[u,o];return json({paused:true});}});
 const result=await b.pause(true);assert.equal(result.paused,true);assert.equal(called[0],'http://127.0.0.1:5555/api/sending/pause');assert.equal(called[1].method,'POST');assert.equal(called[1].body,'{}');
});
test('sales: secret fields and exact token in nested strings are redacted',()=>{
 const result=cleanResponse({agent_token:TOKEN,password:'secret',nested:[{note:`prefix ${TOKEN} suffix`,apiKey:'k'}],company:'Example'},TOKEN);
 assert.equal(result.agent_token,'[redacted]');assert.equal(result.nested[0].note,'prefix [redacted] suffix');assert.equal(result.nested[0].apiKey,'[redacted]');assert.equal(result.company,'Example');
});
test('sales: prototype pollution fields discarded',()=>{
 const result=cleanResponse(JSON.parse('{"__proto__":{"polluted":true},"constructor":"x","company":"Example"}'));
 assert.equal(Object.hasOwn(result,'__proto__'),false);assert.equal(Object.hasOwn(result,'constructor'),false);assert.equal({}.polluted,undefined);
});
test('sales: excessive nesting is bounded',()=>{
 let v={name:'x'};for(let i=0;i<25;i++)v={nested:v};assert.ok(JSON.stringify(cleanResponse(v)).includes('nested data omitted'));
});
for(const status of [401,403])test(`sales: upstream ${status} becomes 502, does not expire CoffeeCODEHub login`,async()=>{
 const b=createBridge({env,fetchImpl:async()=>new Response(TOKEN,{status})});await assert.rejects(b.read('today'),e=>e.status===502&&e.code==='UPSTREAM_AUTH'&&!e.message.includes(TOKEN));
});
test('sales: upstream error response body is never exposed',async()=>{
 const b=createBridge({env,fetchImpl:async()=>new Response(`secret ${TOKEN}`,{status:500})});await assert.rejects(b.read('today'),e=>e.code==='UPSTREAM_ERROR'&&!e.message.includes(TOKEN));
});
test('sales: transport errors and redirect failures are sanitized',async()=>{
 const b=createBridge({env,fetchImpl:async()=>{throw new Error(`url secret ${TOKEN}`);}});await assert.rejects(b.read('today'),e=>e.code==='UPSTREAM_UNAVAILABLE'&&!e.message.includes(TOKEN));
});
test('sales: HTML/error pages rejected',async()=>{
 const b=createBridge({env,fetchImpl:async()=>new Response('<html>error</html>',{headers:{'content-type':'text/html'}})});await assert.rejects(b.read('today'),e=>e.code==='BAD_RESPONSE');
});
test('sales: invalid JSON rejected',async()=>{
 const b=createBridge({env,fetchImpl:async()=>new Response('{bad',{headers:{'content-type':'application/json'}})});await assert.rejects(b.read('today'),e=>e.code==='BAD_RESPONSE');
});
test('sales: content-length over limit blocked',async()=>{
 const b=createBridge({env,fetchImpl:async()=>new Response('{}',{headers:{'content-type':'application/json','content-length':String(MAX_BYTES+1)}})});await assert.rejects(b.read('today'),e=>e.code==='RESPONSE_TOO_LARGE');
});
test('sales: streaming body over limit blocked without content-length',async()=>{
 const b=createBridge({env,fetchImpl:async()=>json({text:'x'.repeat(MAX_BYTES)})});await assert.rejects(b.read('today'),e=>e.code==='RESPONSE_TOO_LARGE');
});
test('sales: redaction also applied to successful HTTP responses',async()=>{
 const b=createBridge({env,fetchImpl:async()=>json({name:'Example',note:TOKEN,access_token:'different-secret'})});const v=await b.read('companies');assert.equal(v.name,'Example');assert.equal(v.note,'[redacted]');assert.equal(v.access_token,'[redacted]');
});
test('sales: real local HTTP roundtrip sends only the restricted bearer and fixed GET',async t=>{
 const received=[];const server=http.createServer((req,res)=>{received.push({url:req.url,method:req.method,auth:req.headers.authorization,origin:req.headers.origin});res.setHeader('Content-Type','application/json');res.end(JSON.stringify({companies:[{id:1,name:'Fictional test company'}]}));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>{server.closeAllConnections();server.close();});
 const b=createBridge({env:{...env,CCH_SELLBIRD_URL:`http://127.0.0.1:${server.address().port}`}});const data=await b.read('companies');
 assert.equal(data.companies[0].id,1);assert.equal(received[0].auth,`Bearer ${TOKEN}`);assert.equal(received[0].method,'GET');assert.equal(received[0].url,'/api/companies');assert.equal(received[0].origin,undefined);
});
function mockedRouter(active=true){
 const routes=[],uses=[];const auth=()=>{};let lookup=0;
 const router={use:fn=>uses.push(fn),get:(p,h)=>routes.push(['GET',p,h]),post:(p,h)=>routes.push(['POST',p,h])};
 const Admin={findById:()=>{lookup++;return{select:()=>({lean:async()=>active?{isActive:true,role:'admin'}:null})};}};
 const bridge={status:()=>publicStatus({}),read:async()=>({items:[]}),company:async()=>({}),pause:async()=>({paused:true})};
 const context={require:name=>{
   if(name==='express')return{Router:()=>router};if(name==='express-rate-limit')return()=>()=>{};if(name==='../middleware/auth')return auth;if(name==='../models/Admin')return Admin;if(name==='../services/salesBridge')return{createBridge:()=>bridge,SalesBridgeError:require('../services/salesBridge').SalesBridgeError};throw new Error(name);
 },module:{exports:{}},Date};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../routes/salesRoutes.js'),'utf8'),context);
 return{routes,uses,auth,lookup:()=>lookup};
}
test('sales route wiring (mocked): auth and active account checks precede handlers',async()=>{
 const m=mockedRouter(false);assert.equal(m.uses[1],m.auth);let result,next=false;
 const res={status(n){this.statusCode=n;return this;},json(v){result=v;}};
 await m.uses[2]({admin:{id:'a'.repeat(24)}},res,()=>{next=true;});assert.equal(res.statusCode,403);assert.equal(next,false);assert.equal(m.lookup(),1);
});
test('sales route wiring (mocked): invalid admin id blocked before DB lookup',async()=>{
 const m=mockedRouter();const res={status(n){this.statusCode=n;return this;},json(){}};
 await m.uses[2]({admin:{id:'invalid'}},res,()=>assert.fail('must deny'));assert.equal(res.statusCode,403);assert.equal(m.lookup(),0);
});
test('sales route wiring (mocked): exact methods, no send/resume/approve route',()=>{
 const m=mockedRouter();assert.deepEqual(m.routes.map(([method,p])=>[method,p]),[['GET','/status'],['GET','/read/:resource'],['GET','/companies/:id/:view'],['POST','/pause']]);
});
test('sales route wiring (mocked): private no-store on all route responses',()=>{
 const m=mockedRouter();const headers={};let next=false;m.uses[0]({}, {setHeader:(k,v)=>{headers[k]=v;}},()=>{next=true;});assert.match(headers['Cache-Control'],/no-store/);assert.equal(next,true);
});
test('sales route wiring (mocked): unknown mutations rejected',()=>{
 const m=mockedRouter();const res={status(n){this.statusCode=n;return this;},json(v){this.body=v;}};m.uses.at(-1)({method:'POST'},res);assert.equal(res.statusCode,405);
});
