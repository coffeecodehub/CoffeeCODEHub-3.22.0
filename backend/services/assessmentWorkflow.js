'use strict';
const {fail,text}=require('../utils/validation');
const {scoreQuiz}=require('./assessmentService');
// Human decision is separate from a passing score. No certificate is created here.
function reviewUpdate(app,body={},adminId){
 if(!['submitted','reviewed'].includes(app.assignedTest?.status))fail('Submit the quiz before admin review.',409);
 if(app.certificate?.issued)fail('An issued certificate must be managed in Certificates, not overwritten by review.',409);
 if(!['approved','rejected'].includes(body.decision))fail('Choose approve or reject.',422);
 const type=body.employmentType||app.employmentType;
 if(body.decision==='approved'&&!['employee','intern'].includes(type))fail('Choose employee or intern before approving.',422);
 const score=scoreQuiz(app.testQuestions,app.testAnswers);
 return {status:body.decision,...(body.decision==='approved'?{employmentType:type}:{}),
  'assignedTest.status':'reviewed','assignedTest.reviewNotes':text(body.reviewNotes,4000),
  'assignedTest.reviewedAt':new Date(),'assignedTest.reviewedBy':adminId,
  'assignedTest.score':score.score,'assignedTest.maxScore':score.maxScore,
  'certificate.requestStatus':body.decision==='approved'?'approved':'rejected',
  'certificate.reviewedAt':new Date(),'certificate.reviewedBy':adminId};
}
module.exports={reviewUpdate};
