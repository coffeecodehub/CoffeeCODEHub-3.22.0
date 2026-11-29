const router=require('express').Router();
const auth=require('../middleware/auth');
const Template=require('../models/QuizTemplate');
const {categories,categoryLabels,defaultTemplate,validateTemplate}=require('../services/assessmentService');
const {specialties}=require('../services/roleAssessments');
router.use(auth,(req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/',async(req,res,next)=>{try{const saved=await Template.find().lean();res.json({success:true,data:categories.map(category=>{
 const own=saved.find(x=>x.category===category);
 const family=specialties.find(x=>x.key===category)?.family;
 const inherited=!own&&family?saved.find(x=>x.category===family):null;
 const source=own||inherited||defaultTemplate(category);
 return {category,label:categoryLabels[category],title:source.title,instructions:source.instructions,questions:source.questions,shuffle:source.shuffle!==false,revision:own?.revision||0,inheritedFrom:inherited?categoryLabels[family]:null};
})});}catch(e){next(e);}});
router.put('/:category',async(req,res,next)=>{try{
 const clean=validateTemplate(req.body,req.params.category);
 const revision=Number(req.body.revision);if(!Number.isInteger(revision)||revision<0)return res.status(400).json({success:false,message:'Reload the quiz editor before saving.'});
 let data;
 if(revision===0){try{data=await Template.create({...clean,revision:1,updatedBy:req.admin.id});}catch(e){if(e.code===11000)return res.status(409).json({success:false,message:'Another administrator saved this quiz. Reload before editing.'});throw e;}}
 else data=await Template.findOneAndUpdate({category:clean.category,revision},{$set:{...clean,updatedBy:req.admin.id},$inc:{revision:1}},{returnDocument:'after',runValidators:true});
 if(!data)return res.status(409).json({success:false,message:'This quiz changed in another session. Reload before saving.'});
 res.json({success:true,data,message:'Quiz saved. New applicants receive this version immediately; existing attempts are unchanged.'});
 }catch(e){if(e.status)return res.status(e.status).json({success:false,message:e.message});next(e);}});
module.exports=router;
