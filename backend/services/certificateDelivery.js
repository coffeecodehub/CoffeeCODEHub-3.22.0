'use strict';
const crypto=require('node:crypto');
const {fail,text}=require('../utils/validation');
/** Certificate delivery deliberately has no automatic resend loop. The saved
 * application email is the only recipient. Uncertain provider results require
 * human review, rather than silently creating duplicate certificate messages. */
function createCertificateDelivery({Application,certificatePDF,documentSettings,sendCertificateEmail,
 configured=()=>true,blocked=()=>process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true',clock=()=>new Date()}){
 return async function deliver(id,{resend=false}={}){
  const app=await Application.findById(id);
  if(!app?.certificate?.issued||app.certificate.revokedAt)fail('Issue an active certificate first.',409);
  const cert=app.certificate,recipient=app.email;
  if(cert.emailStatus==='sent'&&!resend)fail('Certificate already accepted by the provider. Use explicit resend only after checking the applicant inbox.',409);
  if(blocked()||!configured()){
   const message=blocked()?'Certificate issued, but email delivery is blocked by local-test mode.':'Certificate issued, but SMTP/Resend is not configured. Configure website email and use Email certificate.';
   if(!['sent','sending','uncertain'].includes(cert.emailStatus))await Application.updateOne({_id:app._id,'certificate.certificateNumber':cert.certificateNumber,'certificate.emailStatus':{$nin:['sent','sending','uncertain']}},{$set:{'certificate.emailStatus':'blocked','certificate.emailError':message}});
   return {status:'blocked',message,recipient};
  }
  const now=clock(),cutoff=new Date(now.getTime()-120000);
  if(cert.emailSendingAt&&new Date(cert.emailSendingAt)>cutoff)fail('A certificate email is already being processed. Do not retry.',409);
  if(['sending','uncertain'].includes(cert.emailStatus)&&!resend)fail('Previous delivery is uncertain. Check provider logs/inbox before explicitly resending.',409);
  const owner=crypto.randomBytes(16).toString('hex');
  const lock=await Application.findOneAndUpdate({_id:app._id,'certificate.issued':true,'certificate.revokedAt':null,
   'certificate.certificateNumber':cert.certificateNumber,
   ...(!resend?{'certificate.emailStatus':{$nin:['sent','sending','uncertain']}}:{}),
   $or:[{'certificate.emailSendingAt':null},{'certificate.emailSendingAt':{$lt:cutoff}}]},
   {$set:{'certificate.emailSendingAt':now,'certificate.emailOwner':owner,'certificate.emailStatus':'sending','certificate.emailError':''}},
   {returnDocument:'after'});
  if(!lock)fail('Another certificate action changed this record. Refresh before sending.',409);
  const filter={_id:app._id,'certificate.emailOwner':owner,'certificate.certificateNumber':cert.certificateNumber};
  let attempted=false;
  try{
   const pdf=await certificatePDF(lock,lock.certificate.settingsSnapshot||await documentSettings());
   // Rendering can outlast the lock. Recheck ownership and renew the send
   // window immediately before handing these bytes to the provider.
   const active=await Application.updateOne({...filter,'certificate.revokedAt':null},{$set:{'certificate.emailSendingAt':clock()}});
   if(!active.matchedCount)return {status:'failed',recipient,message:'The certificate changed before delivery. Refresh the record.'};
   // Never pass a caller-supplied recipient. emailService addresses application.email.
   attempted=true;const receipt=await sendCertificateEmail(lock,pdf);
   if(!receipt?.id)throw new Error('Provider acceptance could not be confirmed.');
   const saved=await Application.updateOne(filter,{$set:{'certificate.emailStatus':'sent','certificate.emailSentAt':clock(),'certificate.emailProviderId':receipt.id,'certificate.emailError':''},$unset:{'certificate.emailSendingAt':1,'certificate.emailOwner':1}});
   if(!saved.matchedCount)return {status:'uncertain',recipient,message:'Provider accepted the email but the record changed. Check delivery before resending.'};
   return {status:'sent',recipient,message:'Certificate PDF accepted by the email provider for the saved application address. Inbox delivery is not guaranteed.'};
  }catch(e){
   const status=attempted?'uncertain':'failed';
   const message=attempted?'Provider delivery could not be confirmed. Check mail logs/inbox before resending.':'The certificate PDF could not be prepared. Check the saved template/signatures and retry.';
   await Application.updateOne(filter,{$set:{'certificate.emailStatus':status,'certificate.emailError':text(message,600)},$unset:{'certificate.emailSendingAt':1,'certificate.emailOwner':1}}).catch(()=>{});
   return {status,recipient,message};
  }
 };
}
module.exports={createCertificateDelivery};
