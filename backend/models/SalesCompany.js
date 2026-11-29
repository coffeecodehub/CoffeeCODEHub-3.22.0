"use strict";
const mongoose=require('mongoose');
module.exports=mongoose.model('SalesCompany',new mongoose.Schema({
 websiteKey:{type:String,unique:true,index:true,required:true},website:{type:String,required:true,maxLength:1600},name:{type:String,maxLength:200},country:String,city:String,industry:String,
 discoverySource:String,attribution:String,discoveredAt:Date,status:{type:String,enum:['new','researched','research-failed','do-not-contact'],default:'new',index:true},
 research:{type:mongoose.Schema.Types.Mixed,default:null},researchJob:{type:mongoose.Schema.Types.ObjectId,ref:'SalesResearchJob',default:null},notes:{type:String,maxLength:2000,default:''},
 lastError:{type:String,default:''},createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'Admin'},
},{timestamps:true}));
