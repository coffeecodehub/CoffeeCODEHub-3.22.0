const mongoose=require('mongoose');
module.exports=mongoose.model('AssistantKnowledge',new mongoose.Schema({
 question:{type:String,required:true,trim:true,maxLength:240},
 answer:{type:String,required:true,trim:true,maxLength:1800},
 tags:[{type:String,trim:true,maxLength:45}],
 isPublished:{type:Boolean,default:true},
 displayOrder:{type:Number,default:0}
},{timestamps:true}));
