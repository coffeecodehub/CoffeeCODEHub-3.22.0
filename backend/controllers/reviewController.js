const Review=require('../models/Review');
const {uploadBuffer,deleteMedia}=require('../services/mediaService');
const {text,webUrl,validId}=require('../utils/validation');
exports.create=async(req,res)=>{try{
 const rating=Number(req.body.rating);const clientName=text(req.body.clientName,120);const feedbackText=text(req.body.feedbackText,5000);
 if(!clientName||!feedbackText||!Number.isInteger(rating)||rating<1||rating>5)return res.status(400).json({success:false,message:'Name, a rating from 1 to 5 and feedback are required.'});
 const body={clientName,feedbackText,rating,companyName:text(req.body.companyName,150),clientWebsiteUrl:webUrl(req.body.clientWebsiteUrl),projectLink:webUrl(req.body.projectLink),status:'approved',verifiedClient:false};
 if(req.file){const up=await uploadBuffer(req.file,'coffeecodehub/reviews');body.proofScreenshot=up.secure_url;body.proofScreenshotPublicId=up.public_id;}
 const data=await Review.create(body);res.status(201).json({success:true,message:'Review published successfully.',data});
}catch(e){res.status(400).json({success:false,message:e.message});}};
exports.list=async(req,res)=>res.json({success:true,data:await Review.find().sort({createdAt:-1}).lean()});
exports.listApproved=async(req,res)=>{let query=Review.find({status:'approved'}).select('-proofScreenshotPublicId -__v').sort({createdAt:-1});const limit=Number(req.query.limit);if(Number.isInteger(limit)&&limit>0)query=query.limit(Math.min(limit,100));res.json({success:true,data:await query.lean()});};
exports.update=async(req,res)=>{const update={};for(const key of ['status','verifiedClient','clientName','companyName','rating','feedbackText'])if(req.body[key]!==undefined)update[key]=req.body[key];for(const key of ['clientWebsiteUrl','projectLink'])if(req.body[key]!==undefined)update[key]=webUrl(req.body[key]);const data=await Review.findByIdAndUpdate(req.params.id,{$set:update},{returnDocument:'after',runValidators:true});if(!data)return res.status(404).json({success:false,message:'Review not found.'});res.json({success:true,data});};
exports.remove=async(req,res)=>{if(!validId(req.params.id))return res.status(404).json({success:false,message:'Review not found.'});const review=await Review.findById(req.params.id);if(!review)return res.status(404).json({success:false,message:'Review not found.'});if(review.proofScreenshotPublicId){try{await deleteMedia(review.proofScreenshotPublicId);}catch(e){console.warn('Proof cleanup failed:',e.message);}}await Review.findByIdAndDelete(req.params.id);res.json({success:true,message:'Review deleted successfully.'});};
