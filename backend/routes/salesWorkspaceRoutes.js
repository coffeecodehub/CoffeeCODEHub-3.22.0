"use strict";
const express=require('express'),rateLimit=require('express-rate-limit');
const auth=require('../middleware/auth'),activeAdmin=require('../middleware/activeAdmin');
const Company=require('../models/SalesCompany'),Job=require('../models/SalesResearchJob'),Draft=require('../models/SalesDraft');
const workspace=require('../services/salesWorkspace');
const {loadWebsiteSources,trainingExamples}=require('../services/websiteSources');
const {answerWebsiteQuestion}=require('../services/websiteAssistant');
const {INDUSTRIES,CITIES}=require('../services/salesResearch');
const router=express.Router();
router.use((req,res,next)=>{res.setHeader('Cache-Control','private, no-store, max-age=0');next();});
router.use(auth,activeAdmin);
router.use(rateLimit({windowMs:60000,limit:120,standardHeaders:true,legacyHeaders:false,message:{success:false,message:'Too many workspace requests. Please retry shortly.'}}));
const endpoint=fn=>async(req,res,next)=>{try{const data=await fn(req);res.json({success:true,data});}catch(e){next(e);}};
router.get('/overview',endpoint(async()=>{
 const [companies,researched,excluded,drafts,jobs,active]=await Promise.all([Company.countDocuments(),Company.countDocuments({status:'researched'}),Company.countDocuments({status:'do-not-contact'}),Draft.countDocuments({status:{$ne:'discarded'}}),Job.find().sort({createdAt:-1}).limit(20).select('-owner -__v').lean(),Job.countDocuments({active:true})]);
 return {companies,researched,excluded,drafts,activeJobs:active,jobs,researchEnabled:process.env.CCH_RESEARCH_ENABLED!=='false',sendingEnabled:false,modelProvider:process.env.SUPPORT_AI_PROVIDER||'knowledge',websiteOnly:process.env.SUPPORT_WEBSITE_ONLY!=='false',weightsTrained:false,industries:INDUSTRIES,cities:CITIES};
}));
router.get('/services',endpoint(()=>workspace.services()));
router.get('/companies',endpoint(async()=>({items:await Company.find().sort({createdAt:-1}).limit(200).lean(),total:await Company.countDocuments(),limit:200})));
router.get('/companies/export',async(req,res,next)=>{try{const rows=await Company.find().sort({createdAt:-1}).limit(2000).lean();res.setHeader('X-Export-Limit','2000');res.attachment('CoffeeCODEHub-prospects-unverified.csv').type('text/csv').send('\uFEFF'+workspace.companiesCsv(rows));}catch(e){next(e);}});
router.get('/companies/:id',endpoint(async req=>{const c=await Company.findById(workspace.id(req.params.id)).lean();if(!c)throw workspace.invalid('Business not found.',404);return c;}));
router.post('/companies/import',endpoint(req=>workspace.importUrls(req.body,req.admin.id)));
router.patch('/companies/:id',endpoint(async req=>{
 const {status,notes}=req.body||{};if(!['new','researched','research-failed','do-not-contact'].includes(status)||typeof notes!=='string'||notes.length>2000)throw workspace.invalid('Provide a valid status and notes (maximum 2000 characters).');
 // Only exclusions/restoration may change state; a client cannot assert that research succeeded.
 const current=await Company.findById(workspace.id(req.params.id));if(!current)throw workspace.invalid('Business not found.',404);
 const next=status==='do-not-contact'?'do-not-contact':current.status==='do-not-contact'?(current.research?'researched':'new'):current.status;
 const c=await Company.findByIdAndUpdate(current._id,{$set:{status:next,notes}},{returnDocument:'after',runValidators:true});
 if(next==='do-not-contact'){await Job.updateMany({company:c._id,active:true},{$set:{status:'cancelled',active:false,finishedAt:new Date()},$unset:{owner:1,leaseUntil:1}});await Company.updateOne({_id:c._id},{$unset:{researchJob:1}});}
 return c;
}));
function researchAllowed(req,res,next){if(process.env.CCH_RESEARCH_ENABLED==='false')return res.status(409).json({success:false,message:'Native research is disabled in the backend environment.'});next();}
router.post('/companies/:id/research',researchAllowed,endpoint(req=>{if(req.body?.confirm!==true)throw workspace.invalid('Confirm fetching the public business website.');return workspace.enqueueResearch(req.params.id,req.admin.id);}));
router.post('/discover',researchAllowed,endpoint(req=>workspace.enqueueDiscovery(req.body,req.admin.id)));
router.post('/jobs/:id/cancel',endpoint(async req=>{if(req.body?.confirm!==true)throw workspace.invalid('Confirm cancellation.');const job=await Job.findOneAndUpdate({_id:workspace.id(req.params.id),active:true},{$set:{status:'cancelled',active:false,finishedAt:new Date()},$unset:{owner:1,leaseUntil:1}},{returnDocument:'after'});if(!job)throw workspace.invalid('No active job found.',409);if(job.company)await Company.updateOne({_id:job.company,researchJob:job._id},{$unset:{researchJob:1}});return job;}));
router.get('/drafts',endpoint(async()=>({items:await Draft.find().sort({createdAt:-1}).limit(200).populate('company','name website status').lean(),total:await Draft.countDocuments(),limit:200})));
router.post('/companies/:id/draft',endpoint(req=>workspace.createDraft(req.params.id,req.body?.serviceSlug,req.admin.id)));
router.patch('/drafts/:id',endpoint(async req=>{
 const fields=workspace.validateDraftEdit(req.body||{});const draft=await Draft.findOneAndUpdate({_id:workspace.id(req.params.id),revision:req.body.revision},{$set:fields,$inc:{revision:1}},{returnDocument:'after',runValidators:true});
 if(!draft)throw workspace.invalid('Draft changed in another session or no longer exists. Reload before editing.',409);return draft;
}));
router.get('/knowledge',endpoint(()=>loadWebsiteSources()));
router.post('/knowledge/refresh',endpoint(()=>loadWebsiteSources({refresh:true})));
router.get('/knowledge/dataset',async(req,res,next)=>{try{const index=await loadWebsiteSources();res.attachment('coffeecodehub-website-training-REVIEW-REQUIRED.jsonl').type('application/x-ndjson').send(trainingExamples(index.documents).map(x=>JSON.stringify(x)).join('\n')+'\n');}catch(e){next(e);}});
router.post('/assistant/test',endpoint(async req=>{
 const history=req.body?.history||[];if(!Array.isArray(history)||history.length>200||history.some(x=>!x||!['visitor','ai','human'].includes(x.role)||typeof x.text!=='string'||x.text.length>5000))throw workspace.invalid('Invalid conversation history. Clear the test chat when it exceeds 200 messages.');
 return answerWebsiteQuestion(req.body?.message,history,{knowledgeOnly:req.body?.knowledgeOnly===true});
}));
router.use((req,res)=>res.status(405).json({success:false,message:'Unknown workspace action. Email sending, approval, mailbox access and autopilot are not implemented here.'}));
module.exports=router;
