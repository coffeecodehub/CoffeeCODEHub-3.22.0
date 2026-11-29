'use strict';
/** Real-Mongo integration checks; every external provider is an in-process fixture.
 * Run with CCH_TEST_MONGO_URI=mongodb://127.0.0.1:<port>/ then
 * node backend/testing/sales-mongo-integration.cjs.
 * A uniquely named temporary database is created and deleted by this script.
 */
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const mongoose=require('mongoose');
const models=require('../models/SalesAutomation'),Company=require('../models/SalesCompany');
const {createEngine}=require('../services/autopilot/engine'),p=require('../services/autopilot/policy');
const uri=process.env.CCH_TEST_MONGO_URI||'';
function validateUri(value){
 let u;try{u=new URL(value);}catch{throw new Error('Set CCH_TEST_MONGO_URI to a local MongoDB test server.');}
 if(u.protocol!=='mongodb:'||!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.username||u.password||u.hash||u.search||!['','/'].includes(u.pathname))throw new Error('Tests accept only a loopback MongoDB origin without credentials, database, or query parameters. A unique temporary database is created automatically.');
 return value;
}
const report={suite:'sales-real-mongo',database:'MongoDB (actual Mongoose models and unique indexes)',providers:'in-process fictional Google mailbox/calendar only',realEmailsSent:0,realMeetingsBooked:0,checks:[],passed:false};
async function check(name,fn){try{await fn();report.checks.push({name,pass:true});}catch(e){report.checks.push({name,pass:false,error:e.message});}}
async function fixture(){
 await Promise.all([...Object.values(models).filter(x=>typeof x?.deleteMany==='function'),Company].map(m=>m.deleteMany({})));
 let clock=new Date('2026-11-25T10:00:00Z');const sent=[],mail=[],events=new Map();
 const env={CCH_AUTOPILOT_MODE:'live',CCH_AUTOPILOT_ALLOW_SEND:'true',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',CCH_AUTOPILOT_ENCRYPTION_KEY:'31'.repeat(32),CCH_PUBLIC_API_URL:'https://api.fixture.test',CCH_RESEARCH_ENABLED:'false'};
 await models.Settings.create({...p.DEFAULTS,paused:false,policyConfirmed:true,postalAddress:'FICTIONAL TEST ADDRESS ONLY',teamTimezone:'UTC',workingStart:9,workingEnd:18,minGapMinutes:2,autoBook:true});
 await models.Account.create({key:'google',email:'sender@fixture.test'});
 const company=await Company.create({websiteKey:'business.fixture.test',website:'https://business.fixture.test',name:'FICTIONAL MONGO TEST',status:'researched',research:{checkedPages:[{url:'https://business.fixture.test'}],observations:[{id:'observed-contact',kind:'contact',sourceUrl:'https://business.fixture.test/contact',text:'Test fixture contact page.'}]}});
 const contact=await models.Contact.create({company:company._id,email:'recipient@fixture.test',timezone:'Europe/London',permission:{basis:'opt-in',evidence:'Fictional test recipient permission only.',confirmedAt:clock},verification:{status:'confirmed',evidence:'Fictional test recipient ownership only.',checkedAt:clock}});
 const campaign=await models.Campaign.create({name:'FICTIONAL MONGO QA',status:'active',serviceSlug:'web-development',policyRevision:1});
 const thread=await models.Thread.create({company:company._id,contact:contact._id,campaign:campaign._id});
 const provider={
  async load(){return {email:'sender@fixture.test'};},async thread(){return [...mail];},async bounces(){return [];},
  async send(v){const id='sent'+(sent.length+1);sent.push({...v,id});mail.push({id,threadId:'fixturethread',from:'sender@fixture.test',subject:v.subject,text:v.body,messageId:v.messageId,internalDate:+clock,headers:{}});return {id,threadId:'fixturethread'};},
  async reconcile(id){const r=sent.find(x=>x.messageId===id);return r?{id:r.id,threadId:'fixturethread'}:null;},
  async busy(){return [...events.values()].map(x=>({start:x.start.dateTime,end:x.end.dateTime}));},async getEvent(_,id){return events.get(id)||null;},
  async book({id,slot,recipient,thread}){const event={id,status:'confirmed',start:{dateTime:slot.start},end:{dateTime:slot.end},attendees:[{email:recipient}],extendedProperties:{private:{cchThread:String(thread)}},htmlLink:'https://calendar.google.com/test-fixture'};events.set(id,event);return event;}
 };
 const options={models,Company,provider,env,now:()=>clock,services:async()=>[{slug:'web-development',title:'Website Development',shortDescription:'Business websites.'}],draft:()=>({subject:'Fictional website enquiry',body:'A test message based on a fixture contact page.',evidenceIds:['observed-contact']}),answer:async()=>({text:'CoffeeCODEHub develops business websites; the team confirms quotations after reviewing requirements.',intent:'services',sources:[{id:'fixture-website-source'}],mode:'approved-knowledge'})};
 const engine=createEngine(options);
 function advance(ms=180000){clock=new Date(+clock+ms);}
 function inbound(text,extra={}){advance();const m={id:'inbound'+(mail.length+1),threadId:'fixturethread',from:contact.email,subject:'Re: Fictional website enquiry',text,messageId:'<inbound'+mail.length+'@fixture.test>',internalDate:+clock,headers:{},...extra};mail.push(m);return m;}
 return {engine,options,company,contact,campaign,thread,provider,env,sent,mail,events,inbound,advance,now:()=>clock};
}
async function main(){
 validateUri(uri);const databaseName='cch_sales_qa_'+crypto.randomBytes(10).toString('hex');
 try{
  await mongoose.connect(uri,{dbName:databaseName,serverSelectionTimeoutMS:5000});
  const info=await mongoose.connection.db.admin().serverInfo();report.mongoVersion=info.version;
  await models.ensureIndexes();await Company.init();
  await check('Required unique indexes are actually created in MongoDB',async()=>{
   for(const [m,key] of [[models.Thread,'company'],[models.Message,'key'],[models.Lock,'key'],[models.Contact,'email']]){
    const indexes=await m.collection.indexes();assert.ok(indexes.some(i=>i.unique&&i.key[key]===1),m.modelName+' '+key);
   }
  });
  await check('Concurrent queue inserts produce one durable intro',async()=>{
   const f=await fixture(),s=await models.Settings.findOne().lean();
   await Promise.all([f.engine.prepare(f.thread,s),f.engine.prepare(f.thread,s),f.engine.prepare(f.thread,s)]);
   assert.equal(await models.Message.countDocuments(),1);
  });
  await check('Independent worker instances share the Mongo lease and send once',async()=>{
   const f=await fixture(),other=createEngine(f.options);
   await Promise.all([f.engine.tick(),other.tick()]);assert.equal(f.sent.length,1);
   assert.equal(await models.Message.countDocuments({state:'sent'}),1);
   assert.equal(await models.Lock.countDocuments(),0);
  });
  await check('Human takeover and return restore an unsent intro once',async()=>{
   const f=await fixture();await f.engine.prepare(f.thread,await models.Settings.findOne().lean());
   await f.engine.handoff(f.thread,'QA owner review.');
   const pending=await models.Message.findOne().lean();assert.equal(pending.state,'cancelled');assert.ok(pending.cancelledAt instanceof Date);
   const restored=await f.engine.resume(f.thread);assert.equal(restored.restoredMessages,1);
   await f.engine.tick();await f.engine.tick();assert.equal(f.sent.length,1);
  });
  await check('Latest unanswered response survives human takeover and return',async()=>{
   const f=await fixture();await f.engine.tick();await models.Settings.updateOne({},{$set:{minGapMinutes:60}});
   f.inbound('What website services do you provide?');await f.engine.tick();await f.engine.handoff(f.thread,'QA owner review.');
   await f.engine.resume(f.thread);await models.Settings.updateOne({},{$set:{minGapMinutes:2}});f.advance();await f.engine.tick();
   assert.equal(f.sent.length,2);assert.equal(await models.Message.countDocuments({purpose:'answer',state:'sent'}),1);
  });
  await check('Service reply, slot choices and repeated booking create one event',async()=>{
   const f=await fixture();await f.engine.tick();f.inbound('What website services do you offer?');await f.engine.tick();
   f.inbound('Can we schedule a meeting?');await f.engine.tick();f.inbound('BOOK A');await f.engine.tick();f.inbound('BOOK A');await f.engine.tick();
   assert.equal(f.events.size,1);const t=await models.Thread.findById(f.thread._id).lean();assert.equal(t.booking.status,'confirmed');
   assert.equal(await models.Message.countDocuments({purpose:'intro',state:'sent'}),1);assert.equal(await models.Message.countDocuments({purpose:'slots',state:'sent'}),1);
  });
  await check('Accepted-but-timed-out transmission reconciles without resend',async()=>{
   const f=await fixture(),send=f.provider.send;f.provider.send=async v=>{await send(v);throw new Error('Fictional lost response.');};
   await f.engine.tick();assert.equal((await models.Message.findOne().lean()).state,'uncertain');
   await f.engine.tick();assert.equal(f.sent.length,1);assert.equal((await models.Message.findOne().lean()).state,'sent');
   assert.equal((await models.Thread.findById(f.thread._id).lean()).mode,'human');
  });
  await check('Uncertain calendar creation is reconciled without duplicate event',async()=>{
   const f=await fixture();await f.engine.tick();f.inbound('Can we schedule a meeting?');await f.engine.tick();
   const book=f.provider.book;f.provider.book=async v=>{await book(v);throw new Error('Fictional lost calendar response.');};
   f.inbound('BOOK A');await f.engine.tick();let t=await models.Thread.findById(f.thread._id).lean();assert.equal(t.booking.status,'uncertain');
   const before=f.sent.length,result=await f.engine.reconcileBooking(t);assert.equal(result.changed,true);assert.equal(f.events.size,1);assert.equal(f.sent.length,before);
   t=await models.Thread.findById(t._id).lean();assert.equal(t.booking.status,'confirmed');assert.equal(t.mode,'human');
  });
  await check('Paused automation still records opt-out and suppresses company',async()=>{
   const f=await fixture();await f.engine.tick();await models.Settings.updateOne({},{$set:{paused:true}});f.inbound('STOP emailing me');await f.engine.tick();
   assert.equal((await models.Thread.findById(f.thread._id).lean()).mode,'stopped');assert.equal((await Company.findById(f.company._id).lean()).status,'do-not-contact');
   assert.ok((await models.Contact.findById(f.contact._id).lean()).suppressedAt);assert.equal(f.sent.length,1);
  });
  await check('An expired lock recovers; a currently held lock blocks another worker',async()=>{
   const f=await fixture();await models.Lock.create({key:'worker',owner:'fixture-owner',until:new Date(+f.now()+60000)});
   const first=await f.engine.tick();assert.equal(first.skipped,'another-worker');assert.equal(f.sent.length,0);
   f.advance(120000);await f.engine.tick();assert.equal(f.sent.length,1);
  });
  await check('Human reply request retries reuse the exact persistent message key',async()=>{
   const f=await fixture();await f.engine.handoff(f.thread,'QA human reply.');
   const value={key:'human:'+f.thread._id+':fixture-request-id',purpose:'human-reply',body:'Fixture human response.'};
   const [a,b]=await Promise.all([f.engine.queue(f.thread,value),f.engine.queue(f.thread,value)]);
   assert.equal(String(a._id),String(b._id));assert.equal(await models.Message.countDocuments(),1);
  });
  report.passed=report.checks.every(x=>x.pass);report.count=report.checks.length;
 }finally{
  if(mongoose.connection.readyState===1){assert.equal(mongoose.connection.db.databaseName,databaseName);await mongoose.connection.dropDatabase();report.temporaryDatabaseRemoved=true;}
  await mongoose.disconnect();
 }
}
main().catch(e=>{report.error=e.message;}).finally(()=>{console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;});
