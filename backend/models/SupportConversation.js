const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 tokenHash:{type:String,required:true,select:false},
 name:{type:String,maxlength:120,default:''},email:{type:String,maxlength:254,default:''},phone:{type:String,maxlength:40,default:''},
 pageUrl:{type:String,maxlength:600,default:''},
 mode:{type:String,enum:['auto','human','ai'],default:'auto'},
 unreadAdmin:{type:Number,default:0,min:0}, unreadVisitor:{type:Number,default:0,min:0},
 lastMessageAt:{type:Date,default:Date.now,index:true},lastNotifiedAt:Date,
 holdingSentAt:Date,needsAttention:{type:String,maxlength:500},meetingRequest:{type:mongoose.Schema.Types.Mixed},
 aiLeaseUntil:Date,aiOwner:String,lastControlAt:Date,lastHandoffJob:mongoose.Schema.Types.ObjectId,
 contactNoticePending:{type:Boolean,default:false},
 turns:{type:Number,default:0,min:0},status:{type:String,enum:['open','closed'],default:'open',index:true},
 consentAt:{type:Date,required:true},
 expiresAt:{type:Date,index:{expires:0}}
},{timestamps:true});
schema.index({status:1,lastMessageAt:-1});
module.exports=mongoose.models.SupportConversation||mongoose.model('SupportConversation',schema);
