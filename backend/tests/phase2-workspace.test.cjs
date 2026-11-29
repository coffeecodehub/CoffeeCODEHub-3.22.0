const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const load=require('./load-mocked.cjs'),{model}=require('./support-memory-store.cjs');
function fixture(){const C=model({status:'new',research:null,researchJob:null,notes:''},['websiteKey']),J=model({active:true,status:'queued',attempts:0}),D=model({status:'draft',revision:1});const W=load('services/salesWorkspace.js',{'../models/SalesCompany':C,'../models/SalesResearchJob':J,'../models/SalesDraft':D,'./salesResearchWorker':{kick(){}}});const R=load('services/salesResearchWorker.js',{'../models/SalesCompany':C,'../models/SalesResearchJob':J,'./salesWorkspace':W});return {C,J,D,W,R};}
test('import rejects all invalid input before any business is written',async()=>{const f=fixture();await assert.rejects(f.W.importUrls({urls:['https://company.com','http://localhost']},'a'),/public/);assert.equal(f.C.rows.length,0);});
test('duplicate website domains reuse records and retain exclusion status',async()=>{const f=fixture();await f.W.importUrls({urls:['https://company.com/']},'a');f.C.rows[0].status='do-not-contact';await f.W.importUrls({urls:['https://www.company.com/contact']},'a');assert.equal(f.C.rows.length,1);assert.equal(f.C.rows[0].status,'do-not-contact');});
test('read-only CSV does not label contacts verified and escapes formula injection',()=>{const f=fixture(),csv=f.W.companiesCsv([{name:'=HYPERLINK("x")',website:'https://company.com/',research:{contacts:[]}}]);assert.match(csv,/'=HYPERLINK/);assert.match(csv,/NOT verified/);});
test('draft editor cannot smuggle sending status or email header lines',()=>{const f=fixture();assert.throws(()=>f.W.validateDraftEdit({subject:'Hi\nBcc:other@company.com',body:'Test',status:'draft',revision:1}));assert.throws(()=>f.W.validateDraftEdit({subject:'Hi',body:'Test',status:'sent',revision:1}));assert.equal(f.W.validateDraftEdit({subject:'Hi',body:'Test',status:'reviewed',revision:1}).sendingEnabled,false);});
test('research job stores real returned evidence and completes without SMTP',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'});const j=await f.J.create({jobKey:`research:${c._id}`,kind:'research',company:c._id});await f.C.updateOne({_id:c._id},{$set:{researchJob:j._id}});
 await f.R.processOne({researcher:async()=>({name:'Fictional company',checkedPages:[{url:'https://company.com/'}],contacts:[],observations:[],warnings:[]})});assert.equal(f.J.rows[0].status,'completed');assert.equal(f.C.rows[0].status,'researched');assert.equal(f.C.rows[0].research.checkedPages.length,1);assert.equal(f.C.rows[0].researchJob,undefined);
});
test('failed research is recorded and releases the UI research slot',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'}),j=await f.J.create({jobKey:'r',kind:'research',company:c._id});await f.C.updateOne({_id:c._id},{$set:{researchJob:j._id}});
 await f.R.processOne({researcher:async()=>{throw new Error('robots denied fixture');}});assert.equal(f.J.rows[0].status,'failed');assert.equal(f.C.rows[0].researchJob,undefined);assert.match(f.C.rows[0].lastError,/robots/);
});
test('cancellation while a fetch is running prevents publication',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'}),j=await f.J.create({jobKey:'r',kind:'research',company:c._id});await f.C.updateOne({_id:c._id},{$set:{researchJob:j._id}});
 await f.R.processOne({researcher:async()=>{await f.J.updateOne({_id:j._id},{$set:{status:'cancelled',active:false}});return {name:'must-not-publish',checkedPages:[],contacts:[]};}});assert.equal(f.J.rows[0].status,'cancelled');assert.equal(f.C.rows[0].research,null);
});
test('excluded company is not fetched',async()=>{const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/',status:'do-not-contact'});await f.J.create({jobKey:'r',kind:'research',company:c._id});let calls=0;await f.R.processOne({researcher:async()=>{calls++;}});assert.equal(calls,0);});
test('stale processing lease can be recovered and completed',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'}),j=await f.J.create({jobKey:'r',kind:'research',company:c._id,status:'running',owner:'old',leaseUntil:new Date(0)});await f.C.updateOne({_id:c._id},{$set:{researchJob:j._id}});await f.R.processOne({researcher:async()=>({checkedPages:[],contacts:[]})});assert.equal(f.J.rows[0].status,'completed');assert.equal(f.J.rows[0].attempts,1);
});
test('discovery fixture writes only provided real-response records, no demo business',async()=>{
 const f=fixture();await f.J.create({jobKey:'d',kind:'discovery',input:{},createdBy:'admin'});await f.R.processOne({discoverer:async()=>({companies:[],attribution:'Fixture',note:'empty fixture'})});assert.equal(f.C.rows.length,0);assert.equal(f.J.rows[0].result.count,0);
});
test('new routes use both JWT and active-admin checks before handlers (source contract)',()=>{const s=fs.readFileSync(require.resolve('../routes/salesWorkspaceRoutes'),'utf8');assert.match(s,/router\.use\(auth,activeAdmin\)/);assert.ok(s.indexOf('router.use(auth,activeAdmin)')<s.indexOf("router.get('/overview'"));assert.doesNotMatch(s,/router\.(post|put|patch)\(['"]\/(?:send|approve|resume|autopilot)/);});
test('all runtime Mongoose new:true options were replaced, not globally silenced',()=>{for(const dir of ['controllers','routes','services'])for(const file of fs.readdirSync(require('path').join(__dirname,'..',dir)).filter(x=>x.endsWith('.js'))){const s=fs.readFileSync(require('path').join(__dirname,'..',dir,file),'utf8');assert.doesNotMatch(s,/\bnew\s*:\s*true\b/,file);assert.doesNotMatch(s,/process\.emitWarning\s*=/,file);}});
test('explicit cron is respected for existing email outbox in development',()=>{const s=fs.readFileSync(require.resolve('../server'),'utf8');assert.match(s,/EMAIL_OUTBOX_WORKER==='in-process'\|\|\(!process\.env\.EMAIL_OUTBOX_WORKER/);const notices=fs.readFileSync(require.resolve('../services/supportNotices'),'utf8');assert.match(notices,/OWNER_NOTIFY_WORKER==='in-process'/);});
test('native research worker contains no email adapter import',()=>{const s=fs.readFileSync(require.resolve('../services/salesResearchWorker'),'utf8');assert.doesNotMatch(s,/require\(['"].*(?:emailService|nodemailer|resend|whatsapp)/);});
test('new research does not become claimable until its company slot is set',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'}),update=f.C.updateOne;let calls=0;
 f.C.updateOne=async(q,u)=>{if(u.$set?.researchJob){assert.equal(f.J.rows[0].status,'preparing');await f.R.processOne({researcher:async()=>{calls++;return {};}});assert.equal(calls,0);}return update(q,u);};
 const job=await f.W.enqueueResearch(c._id,'admin');assert.equal(job.status,'queued');assert.equal(f.C.rows[0].researchJob,job._id);
});
test('interrupted preparation with assigned slot is recovered',async()=>{
 const f=fixture(),c=await f.C.create({websiteKey:'company.com',website:'https://company.com/'}),j=await f.J.create({jobKey:'r',kind:'research',status:'preparing',company:c._id,createdAt:new Date(0)});await f.C.updateOne({_id:c._id},{$set:{researchJob:j._id}});
 await f.R.processOne({researcher:async()=>({name:'Fixture',checkedPages:[],contacts:[]})});assert.equal(f.J.rows[0].status,'completed');
});
test('orphaned preparation fails instead of locking the company permanently',async()=>{const f=fixture();await f.J.create({jobKey:'r',kind:'research',status:'preparing',company:'dead',createdAt:new Date(0)});await f.R.processOne();assert.equal(f.J.rows[0].status,'failed');assert.equal(f.J.rows[0].active,false);});
test('active administrator middleware checks database role and current enabled state',async()=>{
 const A=model(),admin=await A.create({role:'admin',isActive:true}),guard=load('middleware/activeAdmin.js',{'../models/Admin':A});let passed=0,status=200;const res={status(n){status=n;return this;},json(x){return x;}};
 await guard({admin:{id:admin._id}},res,()=>passed++);assert.equal(passed,1);
 A.rows[0].isActive=false;await guard({admin:{id:admin._id}},res,()=>passed++);assert.equal(status,403);assert.equal(passed,1);
});
test('test-mode notification guard prevents provider construction and SMTP sending',async()=>{
 const before=process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS;process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS='true';let calls=0;
 try{const email=load('services/emailService.js',{resend:{Resend:class{constructor(){calls++;}}},nodemailer:{createTransport(){calls++;}},'../utils/validation':{validEmail:()=>true}});await assert.rejects(email.sendEmail({to:'test@example.com',subject:'Fixture'}),/disabled/);assert.equal(calls,0);}finally{if(before===undefined)delete process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS;else process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS=before;}
});
