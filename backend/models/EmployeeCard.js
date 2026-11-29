const mongoose=require('mongoose');
module.exports=mongoose.model('EmployeeCard',new mongoose.Schema({
 employeeId:{type:String,required:true,unique:true,trim:true,maxLength:50},fullName:{type:String,required:true,maxLength:120},designation:{type:String,required:true,maxLength:100},department:{type:String,required:true,maxLength:100},email:{type:String,required:true,lowercase:true},photo:String,photoSnapshot:{type:Buffer,select:false},
 cardType:{type:String,enum:['employee','intern','contractor'],default:'employee'},website:{type:String,required:true},returnText:String,accentColor:{type:String,default:'#1557D2'},issuedAt:Date,expiresAt:Date,createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'Admin'}
},{timestamps:true}));
