'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const load=require('./load-mocked.cjs');
const {fixture}=require('../testing/hiringFixture.cjs');
const {defaultTemplate}=require('../services/assessmentService');
const {assessmentEmailToken,createAccess,verifyAccess}=require('../services/candidateAccess');
const envSecret=process.env.JWT_SECRET;
test.before(()=>{process.env.JWT_SECRET='isolated-hiring-release-test-secret';});
test.after(()=>{if(envSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=envSecret;});

test('fresh installations open the assessment and certificate portal while saved choices take precedence',async()=>{
 function flags(site){return load('services/featureFlagsService.js',{'../models/SiteSettings':{findOne:()=>({select:()=>({lean:async()=>site})})}}).featureFlags();}
 assert.deepEqual(await flags(null),{certificatePortalEnabled:true,applicationQuizEnabled:true});
 assert.deepEqual(await flags({featureFlags:{applicationQuizEnabled:false}}),{certificatePortalEnabled:true,applicationQuizEnabled:false});
 assert.deepEqual(await flags({featureFlags:{applicationQuizEnabled:false,certificatePortalEnabled:false}}),{certificatePortalEnabled:false,applicationQuizEnabled:false});
});
for(const [role,key] of [['Frontend Developer','frontend'],['Backend Developer','backend'],['Mobile App Developer','mobile'],['SEO Specialist','seo'],['Social Media Marketer','social']]){
 test(role+' gets the specialty questions immediately',async()=>{
  const f=fixture();const result=await f.call('application','post','/',{body:{...f.input,desiredRole:role}});
  const template=defaultTemplate(key);
  assert.equal(result.body.quiz.title,template.title);
  assert.deepEqual(result.body.quiz.questions.map(q=>q.question).sort(),template.questions.map(q=>q.question).sort());
  assert.equal(f.Application.rows[0].assignedTest.templateKey,key);
  assert.ok(result.body.quiz.questions.every(q=>q.correct===undefined));
 });
}
test('a saved department quiz stays authoritative until a specialty is customized',async()=>{
 const templates={engineering:{...defaultTemplate('engineering'),title:'Saved department quiz',revision:2}};
 const f=fixture({templates});
 const apply=()=>f.call('application','post','/',{body:{...f.input,desiredRole:'Backend Developer'}});
 assert.equal((await apply()).body.quiz.title,'Saved department quiz');
 templates.backend={...defaultTemplate('backend'),title:'Saved backend quiz',revision:1};
 assert.equal((await apply()).body.quiz.title,'Saved backend quiz');
 assert.equal(f.Application.rows[0].assignedTest.title,'Saved department quiz');
});
test('blocked reminders preserve the private link, answers and score; recovery revokes both links',async()=>{
 const f=fixture();const r=await f.call('application','post','/',{body:f.input});
 const id=r.body.data._id;const token=r.body.accessToken;
 const send=()=>f.call('application','post','/:id/test/send',{id});
 const first=await send();const second=await send();
 assert.equal(first.body.emailDelivery,'failed');assert.equal(first.body.portalUrl,second.body.portalUrl);
 const reminder=new URLSearchParams(new URL(first.body.portalUrl).hash.slice(1)).get('token');
 assert.ok(reminder && reminder!==token);
 assert.equal((await f.call('application','get','/:id/portal',{id,token:reminder})).statusCode,200);
 const row=f.Application.rows[0];const answers=row.testQuestions.map(q=>q.correct);
 assert.equal((await f.call('application','post','/:id/test/submit',{id,token,body:{answers}})).body.data.score,6);
 assert.equal((await send()).statusCode,409);
 const replacement=createAccess();row.accessTokenHash=replacement.hash;
 assert.ok(!verifyAccess(row,reminder)&&!verifyAccess(row,token)&&verifyAccess(row,replacement.token));
 assert.equal((await f.call('application','get','/:id/portal',{id,token:reminder})).statusCode,404);
 assert.notEqual(assessmentEmailToken(row),reminder);
});
test('a general recruitment save cannot undo submission, forge a score, or approve without review',async()=>{
 const f=fixture();const r=await f.call('application','post','/',{body:f.input});const id=r.body.data._id;
 const row=f.Application.rows[0],old=structuredClone(row.assignedTest),answers=row.testQuestions.map(q=>q.correct);
 await f.call('application','post','/:id/test/submit',{id,token:r.body.accessToken,body:{answers}});
 const save=body=>f.call('application','put','/:id',{id,body});
 assert.equal((await save({assignedTest:old})).statusCode,409);
 assert.equal((await save({status:'approved'})).statusCode,422);
 assert.equal((await save({adminNotes:'Checked submission.',assignedTest:{status:'submitted',score:0,maxScore:999}})).statusCode,200);
 assert.equal(row.assignedTest.score,6);assert.equal(row.assignedTest.maxScore,6);
 assert.deepEqual(row.testAnswers,answers);assert.equal(row.status,'under-review');
});
test('new public and private certificate renders include the saved role while older documents keep their layout',async()=>{
 const {renderCertificate}=require('../services/documentService');
 const input={fullName:'Local Test',certificate:{layoutVersion:2,roleLabel:'Backend Developer',issuedAt:new Date('2026-11-01'),certificateNumber:'FIXTURE'}};
 const updated={...input,certificate:{...input.certificate,roleLabel:'SEO Specialist'}};
 const [backend,seo]=await Promise.all([renderCertificate(input),renderCertificate(updated)]);
 assert.ok(!backend.equals(seo));
 delete input.certificate.layoutVersion;delete updated.certificate.layoutVersion;
 const [legacyA,legacyB]=await Promise.all([renderCertificate(input),renderCertificate(updated)]);
 assert.ok(legacyA.equals(legacyB));
});
