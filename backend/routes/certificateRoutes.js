const r=require('express').Router();
const crypto=require('node:crypto');
const auth=require('../middleware/auth');
const App=require('../models/TeamApplication');
const {fail,validId,text}=require('../utils/validation');
const {documentSettings,publicCertificate}=require('../services/certificateService');
const {eligibility}=require('../services/certificatePolicy');
const {renderCertificate,certificatePDF}=require('../services/documentService');
const {sendCertificateEmail,emailConfigured}=require('../services/emailService');
const {createCertificateDelivery}=require('../services/certificateDelivery');
const deliverCertificate=createCertificateDelivery({Application:App,certificatePDF,documentSettings,sendCertificateEmail,configured:emailConfigured});
r.use((req,res,next)=>{res.set('Cache-Control','no-store');res.set('X-Robots-Tag','noindex, nofollow');next();});
r.get('/public/:id',async(req,res)=>res.json({success:true,data:await publicCertificate(req.params.id)}));
r.get('/public/:id/pdf',async(req,res)=>{const {application,settings}=await publicCertificate(req.params.id);const bytes=await certificatePDF(application,settings);res.set('Content-Disposition',`attachment; filename="${application.certificate.certificateNumber}.pdf"`).type('application/pdf').send(bytes);});
r.get('/public/:id/png',async(req,res)=>{const {application,settings}=await publicCertificate(req.params.id);res.type('image/png').send(await renderCertificate(application,settings));});
r.use(auth);
r.get('/admin',async(req,res)=>res.json({success:true,data:await App.find({}).sort({createdAt:-1}).lean()}));
r.get('/template-preview',async(req,res)=>{
 const settings=await documentSettings();
 const sample={fullName:'Recipient Name',certificate:{layoutVersion:2,roleLabel:'Role assessment',issuedAt:new Date(),recipientName:'Recipient Name',certificateNumber:'CCH-PREVIEW'}};
 res.type('image/png').send(await renderCertificate(sample,settings));
});
async function getApplication(id){if(!validId(id))throw fail(404,'Application not found.');const app=await App.findById(id);if(!app)throw fail(404,'Application not found.');return app;}
r.post('/:id/preview',async(req,res)=>{const app=await getApplication(req.params.id);const data=app.toObject();if(!data.certificate?.issued)data.certificate={...data.certificate,layoutVersion:2,issuedAt:new Date(),recipientName:text(req.body.recipientName||app.fullName,120),roleLabel:text(req.body.roleLabel||app.desiredRole,100),certificateNumber:'PREVIEW — NOT ISSUED'};const settings=data.certificate?.settingsSnapshot||await documentSettings();res.type('image/png').send(await renderCertificate(data,settings));});
r.post('/:id/issue',async(req,res)=>{
 const app=await getApplication(req.params.id);const reason=eligibility(app);if(reason)throw fail(409,reason);
 const settings=await documentSettings();const recipientName=text(req.body.recipientName||app.fullName,120);if(!recipientName)throw fail(400,'Recipient name is required.');
 const certificate={layoutVersion:2,issued:true,issuedAt:new Date(),requestStatus:'approved',reviewedAt:new Date(),reviewedBy:req.admin.id,recipientName,roleLabel:text(req.body.roleLabel||app.desiredRole,100),certificateType:'Certificate of Completion',certificateNumber:`CCH-${new Date().getUTCFullYear()}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,settingsSnapshot:settings,emailStatus:'not-sent'};
 // Render before persisting so invalid image/signature configuration cannot issue a broken document.
 await renderCertificate({...app.toObject(),certificate},settings);
 const updated=await App.findOneAndUpdate({_id:app._id,'certificate.issued':{$ne:true},'assignedTest.status':'reviewed',status:{$in:['approved','joined']},employmentType:{$in:['employee','intern']}},{$set:{certificate}},{returnDocument:'after',runValidators:true});
 if(!updated)throw fail(409,'The application changed. Refresh and try again.');
 // Human issuance is the authorization. Saving the document and sending it are
 // separate outcomes: a mail failure must never generate a second certificate.
 let delivery={status:'not-requested',recipient:updated.email,message:'Certificate issued without email.'};
 if(req.body.sendEmail!==false){try{delivery=await deliverCertificate(updated._id);}catch(e){delivery={status:'failed',recipient:updated.email,message:e.message};}}
 const latest=await App.findById(updated._id);
 res.status(201).json({success:true,data:latest||updated,emailDelivery:delivery.status,recipient:delivery.recipient,message:delivery.message});
});
r.get('/:id/pdf',async(req,res)=>{const app=await getApplication(req.params.id);if(!app.certificate?.issued||app.certificate.revokedAt)throw fail(409,'An active issued certificate is required.');res.set('Content-Disposition',`attachment; filename="${app.certificate.certificateNumber}.pdf"`).type('application/pdf').send(await certificatePDF(app,app.certificate.settingsSnapshot||await documentSettings()));});
r.post('/:id/email',async(req,res)=>{
 if(!validId(req.params.id))throw fail(404,'Application not found.');
 const delivery=await deliverCertificate(req.params.id,{resend:req.body.resend===true});
 res.json({success:true,emailDelivery:delivery.status,recipient:delivery.recipient,message:delivery.message});
});
r.post('/:id/revoke',async(req,res)=>{
 const reason=text(req.body.reason,500);
 if(reason.length<5)fail('Give a revocation reason (at least 5 characters).');
 const app=await getApplication(req.params.id);
 if(!app.certificate?.issued)fail('No certificate has been issued.',409);
 const now=new Date();
 const revoked=await App.findOneAndUpdate({_id:app._id,'certificate.issued':true,'certificate.revokedAt':null,
  $or:[{'certificate.emailSendingAt':null},{'certificate.emailSendingAt':{$lt:new Date(now.getTime()-120000)}}]},
  {$set:{'certificate.revokedAt':now,'certificate.revocationReason':reason},$unset:{'certificate.emailOwner':1,'certificate.emailSendingAt':1}},
  {returnDocument:'after',runValidators:true});
 if(!revoked)fail('An email is being processed or the certificate is already revoked. Refresh the record.',409);
 res.json({success:true,data:revoked});
});
module.exports=r;
