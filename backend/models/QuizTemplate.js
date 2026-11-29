const mongoose=require('mongoose');
const {categories}=require('../services/assessmentService');
const Question=new mongoose.Schema({question:{type:String,required:true,maxLength:500},options:[String],correct:{type:Number,required:true}},{_id:false});
module.exports=mongoose.model('QuizTemplate',new mongoose.Schema({category:{type:String,enum:categories,unique:true,required:true},title:{type:String,required:true},instructions:{type:String,required:true},questions:[Question],shuffle:{type:Boolean,default:true},revision:{type:Number,default:1},updatedBy:{type:mongoose.Schema.Types.ObjectId,ref:'Admin'}},{timestamps:true}));
