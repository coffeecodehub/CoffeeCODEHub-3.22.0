"use strict";
const Company=require('../models/SalesCompany'),Job=require('../models/SalesResearchJob'),Draft=require('../models/SalesDraft');
const {normalizePublicUrl}=require('./publicResearchHttp');
const {publicServices}=require('./serviceCatalog');
const {buildDraft,discoveryQuery}=require('./salesResearch');
const {clean}=require('./websiteSources');
function invalid(message,status=422){return Object.assign(new Error(message),{status});}
function id(value){if(!/^[a-f\d]{24}$/i.test(String(value||'')))throw invalid('Invalid record identifier.');return String(value);}
function websiteKey(value){return normalizePublicUrl(value).hostname.toLowerCase().replace(/^www\./,'');}
async function saveCompany(data,admin){
 const url=normalizePublicUrl(data.website).href,key=websiteKey(url);
 const record={website:url,websiteKey:key,name:clean(data.name||key).slice(0,200),country:clean(data.country).slice(0,60),city:clean(data.city).slice(0,120),industry:clean(data.industry).slice(0,120),discoverySource:clean(data.discoverySource||'Admin URL import').slice(0,1600),attribution:clean(data.attribution).slice(0,160),discoveredAt:data.discoveredAt||new Date(),createdBy:admin};
 try{return await Company.findOneAndUpdate({websiteKey:key},{$setOnInsert:record},{upsert:true,returnDocument:'after',runValidators:true,setDefaultsOnInsert:true});}
 catch(e){if(e.code===11000)return Company.findOne({websiteKey:key});throw e;}
}
async function importUrls(body,admin){
 if(!Array.isArray(body.urls)||!body.urls.length||body.urls.length>20)throw invalid('Add 1–20 public website URLs.');
 // Validate every row before mutating. An invalid row does not silently produce a partial import.
 let urls;try{urls=[...new Set(body.urls.map(x=>normalizePublicUrl(x).href))];}catch(e){throw invalid(e.message);}
 const records=[];
 for(const website of urls)records.push(await saveCompany({website},admin));
 return {records,count:records.length,note:'Existing website domains are reused. Imported addresses are not researched or verified yet.'};
}
async function enqueueResearch(companyId,admin){
 const company=await Company.findById(id(companyId));if(!company)throw invalid('Business not found.',404);
 if(company.status==='do-not-contact')throw invalid('Business is marked do not contact; research is blocked.',409);
 let job;
 try{job=await Job.create({jobKey:`research:${company._id}`,kind:'research',status:'preparing',company:company._id,input:{website:company.website},createdBy:admin});}
 catch(e){if(e.code!==11000)throw e;const existing=await Job.findOne({jobKey:`research:${company._id}`,active:true});if(!existing)throw invalid('Job state changed. Refresh and retry.',409);return existing;}
 try{
  const slot=await Company.updateOne({_id:company._id,status:{$ne:'do-not-contact'}},{$set:{researchJob:job._id,lastError:''}});
  if(!slot.matchedCount)throw invalid('Business was excluded before research could start.',409);
  const ready=await Job.findOneAndUpdate({_id:job._id,status:'preparing',active:true},{$set:{status:'queued'}},{returnDocument:'after'});
  if(!ready)throw invalid('Research was cancelled during preparation.',409);
  require('./salesResearchWorker').kick();return ready;
 }catch(e){
  await Job.updateOne({_id:job._id,status:'preparing'},{$set:{status:'failed',active:false,error:'Research initialisation failed. Retry manually.',finishedAt:new Date()}});
  await Company.updateOne({_id:company._id,researchJob:job._id},{$unset:{researchJob:1}});throw e;
 }
}
async function enqueueDiscovery(input,admin){
 discoveryQuery(input);
 if(input.confirm!==true)throw invalid('Confirm the public-data discovery request.');
 const recent=await Job.findOne({kind:'discovery',createdAt:{$gt:new Date(Date.now()-60000)}}).lean();
 if(recent)throw invalid('Only one bounded discovery request per minute is allowed. Review existing results first.',429);
 let job;try{job=await Job.create({jobKey:'discovery:global',kind:'discovery',input:{industry:input.industry,city:input.city,limit:input.limit},createdBy:admin});}
 catch(e){if(e.code===11000)throw invalid('A discovery request is already active.',409);throw e;}
 require('./salesResearchWorker').kick();return job;
}
async function services(){return publicServices(await require('../models/Service').find({}).select('title slug isActive shortDescription fullDescription').lean());}
async function createDraft(companyId,serviceSlug,admin){
 const company=await Company.findById(id(companyId)).lean();if(!company)throw invalid('Business not found.',404);
 const service=(await services()).find(s=>s.slug===serviceSlug);const value=buildDraft(company,service);
 return Draft.create({...value,company:company._id,createdBy:admin});
}
function validateDraftEdit(body){
 if(typeof body.subject!=='string'||!body.subject.trim()||body.subject.length>180||/[\r\n]/.test(body.subject))throw invalid('Subject must be one line, 1–180 characters.');
 if(typeof body.body!=='string'||!body.body.trim()||body.body.length>5000)throw invalid('Draft must be 1–5000 characters.');
 if(!['draft','reviewed','discarded'].includes(body.status)||!Number.isInteger(body.revision)||body.revision<1)throw invalid('Valid draft status and revision required.');
 return {subject:body.subject.trim(),body:body.body.trim(),status:body.status,reviewRequired:body.status!=='reviewed',sendingEnabled:false};
}
function csvField(value){let v=String(value??'');if(/^[\s\uFEFF]*[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';}
function companiesCsv(rows){return [['Business','Website','Country','City','Status','Public email (NOT verified)','Email source','Discovery source','Attribution'],...rows.map(c=>[c.name,c.website,c.country,c.city,c.status,(c.research?.contacts||[]).map(x=>x.email).join('; '),(c.research?.contacts||[]).map(x=>x.sourceUrl).join('; '),c.discoverySource,c.attribution])].map(r=>r.map(csvField).join(',')).join('\r\n');}
module.exports={invalid,id,websiteKey,saveCompany,importUrls,enqueueResearch,enqueueDiscovery,services,createDraft,validateDraftEdit,companiesCsv};
