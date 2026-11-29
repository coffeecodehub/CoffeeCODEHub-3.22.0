"use strict";
const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 jobKey:{type:String,required:true},kind:{type:String,enum:['research','discovery'],required:true},company:{type:mongoose.Schema.Types.ObjectId,ref:'SalesCompany'},input:mongoose.Schema.Types.Mixed,
 status:{type:String,enum:['preparing','queued','running','completed','failed','cancelled'],default:'queued',index:true},active:{type:Boolean,default:true},
 owner:String,leaseUntil:Date,attempts:{type:Number,default:0},result:mongoose.Schema.Types.Mixed,error:String,createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'Admin'},startedAt:Date,finishedAt:Date,
},{timestamps:true});
schema.index({jobKey:1},{unique:true,partialFilterExpression:{active:true}});
module.exports=mongoose.model('SalesResearchJob',schema);
