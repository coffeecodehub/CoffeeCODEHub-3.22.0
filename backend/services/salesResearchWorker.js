"use strict";
// Durable research jobs only. This module never imports an email/SMTP/sending adapter.
const crypto=require('node:crypto');
const Job=require('../models/SalesResearchJob'),Company=require('../models/SalesCompany');
const research=require('./salesResearch');
let busy=false,timer=null,stopped=false;
async function owned(job){return !!await Job.findOne({_id:job._id,owner:job.owner,status:'running',leaseUntil:{$gt:new Date()}}).lean();}
async function processOne({researcher=research.researchWebsite,discoverer=research.discoverBusinesses}={}){
 if(busy)return false;busy=true;let job;
 try{
  // Repair a crash between job insertion and assigning the company research slot.
  const preparing=await Job.findOne({active:true,status:'preparing',createdAt:{$lt:new Date(Date.now()-60000)}}).lean();
  if(preparing){
   const slot=await Company.findOne({_id:preparing.company,researchJob:preparing._id,status:{$ne:'do-not-contact'}}).lean();
   await Job.updateOne({_id:preparing._id,status:'preparing',active:true},{$set:slot?{status:'queued'}:{status:'failed',active:false,error:'Research preparation was interrupted. Retry manually.',finishedAt:new Date()}});
  }
  const owner=crypto.randomBytes(16).toString('hex'),now=new Date();
  job=await Job.findOneAndUpdate({active:true,$or:[{status:'queued'},{status:'running',leaseUntil:{$lt:now}}]},{$set:{status:'running',owner,startedAt:now,leaseUntil:new Date(Date.now()+180000)},$inc:{attempts:1}},{returnDocument:'after',sort:{createdAt:1}});
  if(!job)return false;
  if(job.attempts>3)throw new Error('Research attempt limit reached. Retry manually after checking the error.');
  let result;
  if(job.kind==='research'){
   const company=await Company.findOne({_id:job.company,status:{$ne:'do-not-contact'},researchJob:job._id}).lean();
   if(!company)throw new Error('Business is unavailable, excluded, or research was superseded.');
   const data=await researcher(company.website);
   if(!await owned(job))return true;
   await Company.updateOne({_id:company._id,researchJob:job._id,status:{$ne:'do-not-contact'}},{$set:{name:company.name||data.name,research:data,status:'researched',lastError:''},$unset:{researchJob:1}});
   result={companyId:String(company._id),pages:data.checkedPages.length,contacts:data.contacts.length};
  }else{
   const data=await discoverer(job.input);const ids=[];
   for(const entry of data.companies){if(!await owned(job))return true;const company=await require('./salesWorkspace').saveCompany(entry,job.createdBy);ids.push(String(company._id));}
   result={count:ids.length,companyIds:ids,attribution:data.attribution,note:data.note};
  }
  await Job.updateOne({_id:job._id,owner:job.owner,status:'running'},{$set:{status:'completed',active:false,result,finishedAt:new Date()},$unset:{owner:1,leaseUntil:1}});
 }catch(e){
  if(job){const error=String(e.message||'Research failed').slice(0,250);
   if(await owned(job)){
    if(job.kind==='research')await Company.updateOne({_id:job.company,researchJob:job._id,status:{$ne:'do-not-contact'}},{$set:{status:'research-failed',lastError:error},$unset:{researchJob:1}}).catch(()=>{});
    await Job.updateOne({_id:job._id,owner:job.owner,status:'running'},{$set:{status:'failed',active:false,error,finishedAt:new Date()},$unset:{owner:1,leaseUntil:1}});
   }
  }else console.warn('[sales-research] Worker unavailable:',e.name||'Error');
 }finally{busy=false;}
 return !!job;
}
function kick(){if(stopped||process.env.CCH_BACKGROUND_WORKER==='cron')return;setImmediate(()=>processOne().catch(e=>console.warn('[sales-research]',e.name||'Error')));}
function start(){stopped=false;if(timer)return;timer=setInterval(kick,4000);timer.unref?.();kick();}
function stop(){stopped=true;clearInterval(timer);timer=null;}
module.exports={processOne,start,stop,kick};
