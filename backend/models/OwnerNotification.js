const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 event:{type:String,required:true},channel:{type:String,enum:['email','whatsapp'],required:true},
 summary:{type:String,maxlength:1400,required:true},
 link:{type:String,maxlength:800,default:''},
 detail:{type:mongoose.Schema.Types.Mixed,default:{}},
 state:{type:String,enum:['queued','sending','sent','failed','ambiguous'],default:'queued',index:true},
 attempts:{type:Number,default:0},nextAttemptAt:{type:Date,default:Date.now,index:true},lockedAt:Date,
 sentAt:Date,lastError:String,providerId:String,
 dedupeKey:{type:String,unique:true,sparse:true}
},{timestamps:true});
schema.index({state:1,nextAttemptAt:1});
module.exports=mongoose.models.OwnerNotification||mongoose.model('OwnerNotification',schema);
