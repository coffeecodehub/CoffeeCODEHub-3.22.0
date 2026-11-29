const router=require('express').Router();
const rateLimit=require('express-rate-limit');
const auth=require('../middleware/auth');
const Application=require('../models/TeamApplication');
const {applicationInput,validId,text,webUrl,fail}=require('../utils/validation');
const {scoreQuiz,candidateQuestions}=require('../services/assessmentService');
const {createAccess,verifyAccess,assessmentEmailToken,portalUrl}=require('../services/candidateAccess');
const {sendApplicationEmail}=require('../services/emailService');
const {assessmentFor}=require('../services/quizTemplateService');
const {enqueueApplication}=require('../services/emailOutbox');
const {featureFlags}=require('../services/featureFlagsService');
const publicLimit=rateLimit({windowMs:15*60*1000,max:60,standardHeaders:true,legacyHeaders:false,message:{success:false,message:'Too many requests. Please try again later.'}});
const applyLimit=rateLimit({windowMs:60*60*1000,max:10,standardHeaders:true,legacyHeaders:false,message:{success:false,message:'Too many applications from this connection. Please try again later.'}});
const handle=fn=>async(req,res,next)=>{try{await fn(req,res,next);}catch(e){res.status(e.status||400).json({success:false,message:e.message||'Unable to complete request.'});}};
const tokenFrom=req=>String(req.headers['x-application-token']||'');
async function candidate(req){if(!validId(req.params.id))fail('Application portal not found.',404);const app=await Application.findById(req.params.id).select('+accessTokenHash +testQuestions');if(!verifyAccess(app,tokenFrom(req)))fail('Application portal not found or link expired.',404);return app;}
const adminView=app=>{const plain=app.toObject?app.toObject():{...app};delete plain.accessTokenHash;return plain;};
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('Referrer-Policy','no-referrer');next();});
router.post('/',applyLimit,handle(async(req,res)=>{
 const input=applicationInput(req.body);const access=createAccess();
 const features=await featureFlags();
 // Snapshot the matching quiz BEFORE saving. The applicant gets the same saved
 // questions immediately, independently of email delivery or an admin's presence.
 const assessment=features.applicationQuizEnabled?await assessmentFor(input.desiredRole):null;
 const data=await Application.create({...input,status:assessment?'test-assigned':'new',
  testQuestions:assessment?.questions||[],testAnswers:[],
  assignedTest:assessment?{...assessment.assignedTest,status:'assigned',emailStatus:'queued'}:{status:'not-assigned',emailStatus:'queued'},
  accessTokenHash:access.hash,accessTokenExpiresAt:access.expiresAt});
 let emailDelivery='queued';try{await enqueueApplication(data,portalUrl(data._id,access.token),access.token,{assigned:!!assessment});}catch(e){emailDelivery='failed';console.warn('Application saved; confirmation email could not be queued:',e.message);await Application.updateOne({_id:data._id},{$set:{'assignedTest.emailStatus':'failed','assignedTest.emailError':'Unable to queue confirmation email. Admin may resend.'}}).catch(()=>{});}
 res.status(201).json({success:true,message:assessment?'Application saved. Your role assessment is ready below.':'Application saved. Assessments are currently disabled by the administrator.',data:{_id:data._id,fullName:data.fullName,email:data.email,status:data.status},accessToken:access.token,emailDelivery,quiz:assessment?{status:'assigned',title:data.assignedTest.title,instructions:data.assignedTest.instructions,questions:candidateQuestions(data.testQuestions)}:null});
}));
router.get('/admin',auth,handle(async(req,res)=>{
 const data=await Application.find().select('+testQuestions').sort({createdAt:-1}).lean();res.json({success:true,data});
}));
router.put('/:id',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))fail('Application not found.',404);
 const app=await Application.findById(req.params.id).select('+testQuestions');if(!app)fail('Application not found.',404);
 if(req.body.certificate?.issued!==undefined && req.body.certificate.issued!==app.certificate?.issued)fail('Issue or revoke documents from the Certificates section.',422);
 const update={};
 const old=app.assignedTest||{}, incoming=req.body.assignedTest;
 if(incoming?.status!==undefined && incoming.status!==old.status)fail('The quiz state changed. Refresh Recruitment and use the review action for a submitted quiz.',409);
 if(req.body.status!==undefined && req.body.status!==app.status){
  if(['approved','joined'].includes(req.body.status) && (old.status!=='reviewed'||!['approved','joined'].includes(app.status)))fail('Use Approve review to record the decision on the submitted quiz.',422);
  update.status=req.body.status;
 }
 if(req.body.employmentType!==undefined)update.employmentType=req.body.employmentType;
 for(const key of ['adminNotes','desiredRole'])if(req.body[key]!==undefined)update[key]=text(req.body[key],key==='adminNotes'?4000:120);
 for(const key of ['portfolioUrl','resumeUrl'])if(req.body[key]!==undefined)update[key]=webUrl(req.body[key]);
 if(incoming){
  for(const key of ['title','instructions','submissionLink','reviewNotes'])if(incoming[key]!==undefined)update['assignedTest.'+key]=text(incoming[key],key==='instructions'||key==='reviewNotes'?4000:300);
  if(incoming.dueDate!==undefined){const due=incoming.dueDate?new Date(incoming.dueDate):null;if(due&&!Number.isFinite(due.getTime()))fail('Invalid assessment due date.');update['assignedTest.dueDate']=due;}
 }
 // Updating the whole test subdocument could erase a new submission, delivery receipt
 // or review. Match the observed stage and edit only administration-owned fields.
 const filter={_id:app._id,status:app.status,'certificate.issued':app.certificate?.issued?true:{$ne:true}};
 if(old.status==='not-assigned'||!old.status)filter.$or=[{'assignedTest.status':'not-assigned'},{'assignedTest.status':null}];
 else filter['assignedTest.status']=old.status;
 if(req.body.expectedUpdatedAt){
  const timestamp=new Date(req.body.expectedUpdatedAt);
  if(!Number.isFinite(timestamp.getTime()))fail('Refresh before saving changes.',409);
  filter.updatedAt=timestamp;
 }
 const data=await Application.findOneAndUpdate(filter,{$set:update},{returnDocument:'after',runValidators:true}).select('+testQuestions');
 if(!data)fail('This application changed. Refresh before saving your edits.',409);
 res.json({success:true,data:adminView(data)});
}));
router.post('/:id/review',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))fail('Application not found.',404);
 const app=await Application.findById(req.params.id).select('+testQuestions');if(!app)fail('Application not found.',404);
 const {reviewUpdate}=require('../services/assessmentWorkflow');
 const update=reviewUpdate(app,req.body,req.admin.id);
 const filter={_id:app._id,'assignedTest.status':app.assignedTest.status,'certificate.issued':{$ne:true}};
 if(req.body.expectedUpdatedAt){
  const timestamp=new Date(req.body.expectedUpdatedAt);if(!Number.isFinite(timestamp.getTime()))fail('Refresh before reviewing the submitted answers.',409);
  filter.updatedAt=timestamp;
 }else if(app.updatedAt)filter.updatedAt=app.updatedAt;
 const data=await Application.findOneAndUpdate(filter,{$set:update},{returnDocument:'after',runValidators:true}).select('+testQuestions');
 if(!data)fail('This application changed. Refresh before reviewing again.',409);
 res.json({success:true,message:req.body.decision==='approved'?'Assessment reviewed and application approved. You may now issue and email the certificate.':'Assessment reviewed and application declined.',data:adminView(data)});
}));
router.post('/:id/test/generate',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))fail('Application not found.',404);
 const app=await Application.findById(req.params.id).select('+testQuestions');if(!app)fail('Application not found.',404);
 if(['submitted','reviewed'].includes(app.assignedTest?.status)||app.assignedTest?.status==='assigned'&&app.testQuestions?.length)fail('This assessment has already been assigned or submitted. It cannot be regenerated.',409);
 const assessment=await assessmentFor(app.desiredRole);
 const query={_id:app._id,'assignedTest.status':app.assignedTest?.status||null};
 if(!app.assignedTest?.status||app.assignedTest.status==='not-assigned'){
  delete query['assignedTest.status'];
  query.$or=[{'assignedTest.status':'not-assigned'},{'assignedTest.status':null}];
 }
 if(app.updatedAt)query.updatedAt=app.updatedAt;
 const data=await Application.findOneAndUpdate(query,{$set:{
  testQuestions:assessment.questions,testAnswers:[],
  assignedTest:{...assessment.assignedTest,status:'draft',generatedBy:req.admin.id}
 }},{returnDocument:'after',runValidators:true}).select('+testQuestions');
 if(!data)fail('This assessment changed. Refresh to view the current questions.',409);
 res.json({success:true,message:'Quiz generated from the current template. Review it, then send the assessment.',data:adminView(data)});
}));
router.post('/:id/test/send',auth,handle(async(req,res)=>{
 if(!validId(req.params.id))fail('Application not found.',404);
 const app=await Application.findById(req.params.id).select('+accessTokenHash +testQuestions');if(!app)fail('Application not found.',404);
 if(!['draft','assigned'].includes(app.assignedTest?.status))fail('Generate an assessment before sending it.',409);
 if(!app.testQuestions?.length)fail('This legacy assessment has no saved questions. Generate a draft first.',409);
 const now=new Date();
 if(app.assignedTest.dueDate && new Date(app.assignedTest.dueDate)<now)fail('Set a future due date before sending the assessment.');
 const activeAccess=app.accessTokenHash && (!app.accessTokenExpiresAt||new Date(app.accessTokenExpiresAt)>now);
 const newAccess=activeAccess?null:createAccess();
 const token=newAccess?.token||assessmentEmailToken(app);
 if(!token)fail('The assessment link could not be prepared. Check the backend signing secret.',503);
 const fields={'assignedTest.status':'assigned','assignedTest.assignedAt':app.assignedTest.assignedAt||now,'assignedTest.emailSendingAt':now};
 if(app.assignedTest.status==='draft')fields.status='test-assigned';
 if(newAccess)Object.assign(fields,{accessTokenHash:newAccess.hash,accessTokenExpiresAt:newAccess.expiresAt});
 const claimed=await Application.findOneAndUpdate({_id:app._id,accessTokenHash:app.accessTokenHash||null,
  'assignedTest.status':app.assignedTest.status,$or:[{'assignedTest.emailSendingAt':null},{'assignedTest.emailSendingAt':{$lt:new Date(now.getTime()-120000)}}]},
  {$set:fields},{returnDocument:'after',runValidators:true});
 if(!claimed)fail('The quiz changed or an assessment email is in progress. Refresh Recruitment.',409);
 const url=portalUrl(app._id,token);let deliveryError='';
 try{await sendApplicationEmail(claimed,url,{assigned:true});}catch(e){deliveryError=text(e.message,500)||'Email was not accepted.';}
 const receipt={'assignedTest.emailStatus':deliveryError?'failed':'sent','assignedTest.emailError':deliveryError};
 if(!deliveryError)receipt['assignedTest.emailSentAt']=new Date();
 await Application.updateOne({_id:app._id,'assignedTest.emailSendingAt':now},{$set:receipt,$unset:{'assignedTest.emailSendingAt':1}});
 const current=await Application.findById(app._id).select('+testQuestions');
 if(!current)fail('This application was removed.',404);
 res.json({success:true,message:deliveryError?'Assessment is ready. Email could not be sent. The private link is available below.':'Assessment email accepted by the mail provider.',emailDelivery:deliveryError?'failed':'sent',deliveryError,portalUrl:url,data:adminView(current)});
}));
router.delete('/:id',auth,handle(async(req,res)=>{if(!validId(req.params.id))fail('Application not found.',404);const app=await Application.findById(req.params.id);if(!app)fail('Application not found.',404);if(app.certificate?.issued)fail('Issued certificate records are retained for audit and cannot be deleted. Revoke the certificate from Certificates instead.',409);await Application.findByIdAndDelete(req.params.id);res.json({success:true});}));
router.get('/:id/portal',publicLimit,handle(async(req,res)=>{
 const [app,features]=await Promise.all([candidate(req),featureFlags()]);
 const visible=features.applicationQuizEnabled&&['assigned','submitted','reviewed'].includes(app.assignedTest?.status);
 res.json({success:true,data:{features,application:{id:String(app._id),fullName:app.fullName,email:app.email,desiredRole:app.desiredRole,status:app.status,test:{title:app.assignedTest?.title||'',instructions:app.assignedTest?.instructions||'',status:app.assignedTest?.status||'not-assigned',dueDate:app.assignedTest?.dueDate||null,score:app.assignedTest?.score,maxScore:app.assignedTest?.maxScore},certificate:{requestStatus:app.certificate?.requestStatus||'not-requested',issued:!!app.certificate?.issued&&!app.certificate?.revokedAt,revoked:!!app.certificate?.revokedAt,certificateNumber:app.certificate?.certificateNumber||'',emailStatus:app.certificate?.emailStatus||'not-sent',emailSentAt:app.certificate?.emailSentAt||null}},questions:visible?candidateQuestions(app.testQuestions):[],answers:app.testAnswers||[]}});
}));
router.post('/:id/test/start',publicLimit,handle(async(req,res)=>{
 const features=await featureFlags();if(!features.applicationQuizEnabled)fail('Applications are open, but the assessment is currently disabled by the administrator.',403);
 const app=await candidate(req);const status=app.assignedTest?.status||'not-assigned';
 if(['submitted','reviewed'].includes(status))return res.json({success:true,message:'Your assessment is already submitted.',data:{status}});
 if(status==='assigned'&&app.testQuestions?.length)return res.json({success:true,message:'Your assessment is already open.',data:{status:'assigned',title:app.assignedTest.title,instructions:app.assignedTest.instructions,questions:candidateQuestions(app.testQuestions)}});
 if(status!=='not-assigned')fail('This assessment is managed by the team. Check your portal again after it is opened.',409);
 const assessment=await assessmentFor(app.desiredRole);
 const assigned=await Application.findOneAndUpdate({_id:app._id,accessTokenHash:app.accessTokenHash,$or:[{'assignedTest.status':'not-assigned'},{'assignedTest.status':null}]},{$set:{testQuestions:assessment.questions,testAnswers:[],assignedTest:{...assessment.assignedTest,status:'assigned',emailStatus:'not-sent'},status:'test-assigned'}},{returnDocument:'after',runValidators:true}).select('+testQuestions');
 if(!assigned)fail('This assessment was opened in another tab. Refresh your portal to use the saved questions.',409);
 res.status(201).json({success:true,message:'Your assessment is ready.',data:{status:'assigned',title:assigned.assignedTest.title,instructions:assigned.assignedTest.instructions,questions:candidateQuestions(assigned.testQuestions)}});
}));
router.post('/:id/test/submit',publicLimit,handle(async(req,res)=>{
 const features=await featureFlags();if(!features.applicationQuizEnabled)fail('The assessment is currently disabled by the administrator.',403);
 const app=await candidate(req);if(app.assignedTest?.status!=='assigned')fail('This test is not open for submission.',409);
 if(app.assignedTest.dueDate&&new Date(app.assignedTest.dueDate)<new Date())fail('The assessment deadline has passed. Contact the team.',409);
 const result=scoreQuiz(app.testQuestions,req.body.answers);
 // Atomic state transition prevents concurrent or repeated submissions from replacing a score.
 const data=await Application.findOneAndUpdate({_id:app._id,accessTokenHash:app.accessTokenHash,'assignedTest.status':'assigned'},{$set:{status:'under-review',...(features.certificatePortalEnabled?{'certificate.requestStatus':'pending','certificate.requestedAt':new Date()}:{}),testAnswers:req.body.answers,'assignedTest.status':'submitted','assignedTest.score':result.score,'assignedTest.maxScore':result.maxScore,'assignedTest.submittedAt':new Date()}},{returnDocument:'after'});
 if(!data)fail('This test has already been submitted or the access link changed.',409);
 // The submitted answers are already durable and visible in Recruitment.
 // Notification failures must not discard the result or invite a second submit.
 let ownerNotification='failed';
 try{const {enqueueOwnerNotice,adminLink}=require('../services/ownerNotifications');
  const jobs=await enqueueOwnerNotice('Assessment submitted',`${data.fullName} submitted the ${data.desiredRole} quiz.`,adminLink('?section=Hiring'),{applicant:data.fullName,role:data.desiredRole,score:`${result.score}/${result.maxScore}`},`assessment-submitted:${data._id}`,{channels:['email']});
  ownerNotification=jobs.length?'queued':'failed';
 }catch{console.warn('Assessment saved; owner notice was not queued. Review Recruitment.');}
 res.json({success:true,message:'Quiz submitted. Your answers are saved for admin review. A certificate is issued only after approval.',data:result,ownerNotification});
}));
router.post('/:id/certificate/request',publicLimit,handle(async(req,res)=>{
 const features=await featureFlags();if(!features.certificatePortalEnabled)fail('Certificate requests are currently closed.',403);
 const app=await candidate(req);if(!['submitted','reviewed'].includes(app.assignedTest?.status))fail('Submit the assessment before requesting a certificate.',409);
 if(app.certificate?.requestStatus && app.certificate.requestStatus!=='not-requested')fail('A certificate request already exists.',409);
 const updated=await Application.findOneAndUpdate({_id:app._id,accessTokenHash:app.accessTokenHash,$or:[{'certificate.requestStatus':'not-requested'},{'certificate.requestStatus':null}],'certificate.issued':{$ne:true}},{$set:{'certificate.requestStatus':'pending','certificate.requestedAt':new Date()}},{returnDocument:'after'});
 if(!updated)fail('A certificate request already exists or your access changed.',409);
 res.status(201).json({success:true,message:'Certificate request sent to the administrator.'});
}));
// Backwards-compatible verification URL; the dedicated Certificates module owns document operations.
router.get('/certificate/:id',handle(async(req,res)=>{const {publicCertificate}=require('../services/certificateService');res.json({success:true,data:await publicCertificate(req.params.id)});}));
module.exports=router;
