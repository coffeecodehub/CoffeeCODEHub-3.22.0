const crypto=require('node:crypto');
const Job=require('../models/EmailJob');
const Application=require('../models/TeamApplication');
const {sendApplicationEmail,sendPortalRecoveryEmail}=require('./emailService');
const {verifyAccess}=require('./candidateAccess');
const key=()=>crypto.createHash('sha256').update(process.env.OUTBOX_ENCRYPTION_KEY||process.env.JWT_SECRET||'').digest();
function seal(value){const iv=crypto.randomBytes(12);const c=crypto.createCipheriv('aes-256-gcm',key(),iv);const encrypted=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return [iv.toString('base64'),c.getAuthTag().toString('base64'),encrypted.toString('base64')].join('.');}
function unseal(value){const [iv,tag,bytes]=value.split('.').map(x=>Buffer.from(x,'base64'));const c=crypto.createDecipheriv('aes-256-gcm',key(),iv);c.setAuthTag(tag);return JSON.parse(Buffer.concat([c.update(bytes),c.final()]).toString('utf8'));}
async function enqueueApplication(app,url,token,{assigned=false}={}){return Job.create({applicationId:app._id,payload:seal({url,token,assigned:assigned===true})});}
async function enqueuePortalRecovery(record,email,url){return Job.create({kind:'portal-recovery',applicationId:record.applicationIds[0],payload:seal({email,url,recoveryId:String(record._id)})});}
const UNCERTAIN_NOTE='Email delivery is uncertain; automatic retries are stopped. Check provider logs and the applicant inbox before manually resending.';
async function markApplicationFailure(job,message){
 if(job.kind!=='portal-recovery')await Application.updateOne({_id:job.applicationId,'assignedTest.emailStatus':{$ne:'sent'}},{$set:{'assignedTest.emailStatus':'failed','assignedTest.emailError':message}}).catch(()=>{});
}
async function recoverAbandoned(){
 for(let i=0;i<20;i++){
  const stale=await Job.findOneAndUpdate({status:'sending',lockedAt:{$lt:new Date(Date.now()-120000)}},{$set:{status:'ambiguous',lastError:UNCERTAIN_NOTE}},{returnDocument:'after',sort:{lockedAt:1}});
  if(!stale)break;
  await markApplicationFailure(stale,UNCERTAIN_NOTE);
 }
}
function receiptFields(job,receipt){
 if(typeof receipt?.id!=='string'||!receipt.id.trim())throw Object.assign(new Error(UNCERTAIN_NOTE),{ambiguous:true});
 job.providerId=receipt.id;job.provider=receipt.provider||'';
}
let timer=null,running=false;
async function tick(){
 if(process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true')return;
 if(running)return;running=true;let job,accepted=false;
 try{
  await recoverAbandoned();
  const now=new Date();
  job=await Job.findOneAndUpdate({status:'queued',nextAttemptAt:{$lte:now}},{$set:{status:'sending',lockedAt:now},$inc:{attempts:1}},{returnDocument:'after',sort:{createdAt:1}}).select('+payload');
  if(!job)return;
  const payload=unseal(job.payload);
  if(job.kind==='portal-recovery'){
   const recovery=await require('../models/PortalRecovery').findOne({_id:payload.recoveryId,usedAt:null,expiresAt:{$gt:new Date()}});
   if(!recovery){job.status='cancelled';job.payload='';await job.save();return;}
   receiptFields(job,await sendPortalRecoveryEmail(payload.email,payload.url));accepted=true;
   job.status='sent';job.sentAt=new Date();job.lastError='';job.payload='';await job.save();return;
  }
  const app=await Application.findById(job.applicationId).select('+accessTokenHash');
  if(!app||!verifyAccess(app,payload.token)){job.status='cancelled';job.payload='';await job.save();return;}
  receiptFields(job,await sendApplicationEmail(app,payload.url,{assigned:payload.assigned===true}));accepted=true;
  job.status='sent';job.sentAt=new Date();job.lastError='';job.payload='';await job.save();
  await Application.updateOne({_id:app._id,accessTokenHash:app.accessTokenHash},{$set:{'assignedTest.emailStatus':'sent','assignedTest.emailSentAt':new Date(),'assignedTest.emailError':''}}).catch(()=>{});
 }catch(e){
  console.warn('Email queue could not complete a message.');
  if(job){
   const uncertain=accepted||e.ambiguous===true;
   job.status=uncertain?'ambiguous':job.attempts>=3?'failed':'queued';
   job.lastError=uncertain?UNCERTAIN_NOTE:String(e.message||'Email failed').slice(0,500);
   if(job.status==='queued')job.nextAttemptAt=new Date(Date.now()+Math.min(300000,30000*job.attempts));
   await job.save().catch(()=>{});
   if(['failed','ambiguous'].includes(job.status))await markApplicationFailure(job,job.lastError);
  }
 }finally{running=false;}
}
function start(){if(!timer){timer=setInterval(tick,5000);timer.unref();}}
function stop(){clearInterval(timer);timer=null;}
module.exports={enqueueApplication,enqueuePortalRecovery,start,stop,seal,unseal,tick};
