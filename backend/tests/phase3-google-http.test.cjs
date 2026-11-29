'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {GoogleProvider,exchange,SCOPES}=require('../services/autopilot/google');
const {models}=require('../services/autopilot/memoryFixture');
const {seal}=require('../services/autopilot/crypto');
const env={NODE_ENV:'development',CCH_AUTOPILOT_MODE:'live',CCH_AUTOPILOT_ALLOW_SEND:'true',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',CCH_AUTOPILOT_ENCRYPTION_KEY:'22'.repeat(32),CCH_GOOGLE_CLIENT_ID:'fixture-client',CCH_GOOGLE_CLIENT_SECRET:'fixture-secret',CCH_GOOGLE_REDIRECT_URI:'http://localhost:5000/api/sales-agent/oauth/callback'};
test('actual loopback HTTP fixture: OAuth, encrypted refresh, MIME send, reply parse, freebusy and idempotent calendar creation',async t=>{
 const calls=[],events=new Map();let lastRaw;
 const server=http.createServer(async(req,res)=>{let raw='';for await(const chunk of req)raw+=chunk;calls.push({url:req.url,method:req.method,authorization:req.headers.authorization});res.setHeader('Content-Type','application/json');let value={},status=200;
  if(req.url.startsWith('/token'))value={access_token:'fixture-access',refresh_token:'fixture-refresh',expires_in:3600,scope:SCOPES.join(' ')};
  else if(req.url==='/gmail/v1/users/me/profile')value={emailAddress:'owner@fixture.test'};
  else if(req.url==='/gmail/v1/users/me/messages/send'){const data=JSON.parse(raw);lastRaw=Buffer.from(data.raw,'base64url').toString();value={id:'m001',threadId:'abc123'};}
  else if(req.url.startsWith('/gmail/v1/users/me/threads/'))value={messages:[{id:'reply001',threadId:'abc123',internalDate:'1794391200000',payload:{mimeType:'text/plain',headers:[{name:'From',value:'Client <client@fixture.test>'},{name:'Message-ID',value:'<hello@fixture.test>'},{name:'Reply-To',value:'ignore@fixture.test'}],body:{data:Buffer.from('Do you build websites?').toString('base64url')}}}]};
  else if(req.url.startsWith('/calendar/v3/freeBusy'))value={calendars:{primary:{busy:[]}}};
  else if(req.url.startsWith('/calendar/v3/calendars/primary/events?')){const body=JSON.parse(raw);if(events.has(body.id)){status=409;value={error:'already exists'};}else{value={...body,status:'confirmed',htmlLink:'https://calendar.google.com/fixture'};events.set(body.id,value);}}
  else if(req.url.startsWith('/calendar/v3/calendars/primary/events/')){const id=req.url.split('/').pop();value=events.get(id);if(!value){status=404;value={error:'not found'};}}
  else {status=404;value={error:'unknown fixture route'};}
  res.statusCode=status;res.end(JSON.stringify(value));
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));const origin='http://127.0.0.1:'+server.address().port;
 // Only this test redirects the official fixed hosts to a local fake HTTP server.
 const fetcher=(url,options)=>{const u=new URL(url);assert.ok(['oauth2.googleapis.com','gmail.googleapis.com','www.googleapis.com'].includes(u.hostname));return fetch(origin+u.pathname+u.search,options);};
 const connected=await exchange('fictional-code',{env,fetcher});assert.equal(connected.email,'owner@fixture.test');assert.ok(!connected.tokens.includes('fixture-refresh'));
 const db=models();await db.Account.create({key:'google',...connected});const provider=new GoogleProvider({models:db,fetcher,env});
 const sent=await provider.send({to:'client@fixture.test',subject:'CoffeeCODEHub website query',body:'A fixture, not a real email.',messageId:'<test001@fixture.test>',unsubscribe:'https://api.fixture.test/stop'});assert.equal(sent.id,'m001');assert.match(lastRaw,/To: client@fixture.test/);assert.doesNotMatch(lastRaw,/Bcc:/);
 const replies=await provider.thread('abc123');assert.equal(replies[0].from,'client@fixture.test');assert.equal(replies[0].text,'Do you build websites?');assert.equal((await provider.busy('primary','2026-11-11T00:00:00Z','2026-11-12T00:00:00Z')).length,0);
 const request={calendarId:'primary',id:'cchabc123',slot:{start:'2026-11-12T10:00:00Z',end:'2026-11-12T10:30:00Z'},recipient:'client@fixture.test',settings:{teamTimezone:'UTC'},thread:'fixture-thread'};
 await provider.book(request);await provider.book(request);assert.equal(events.size,1);assert.deepEqual(events.get(request.id).attendees,[{email:'client@fixture.test'}]);assert.ok(calls.some(x=>x.url.includes('conferenceDataVersion=1&sendUpdates=all')));assert.ok(calls.filter(x=>!x.url.startsWith('/token')).every(x=>x.authorization==='Bearer fixture-access'));
});
