const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 conversation:{type:mongoose.Schema.Types.ObjectId,ref:'SupportConversation',required:true,index:true},
 role:{type:String,enum:['visitor','ai','human','system'],required:true},
 text:{type:String,required:true,maxlength:2500},
 status:{type:String,enum:['sent','error'],default:'sent'},
 // A visitor message is the durable reply job. Only NEW messages explicitly enter the queue.
 clientKey:{type:String,maxlength:160},
 clientMessageId:{type:String,maxlength:100},
 replyFor:{type:mongoose.Schema.Types.ObjectId},
 replyState:{type:String,enum:['none','queued','processing','complete','human','failed'],default:'none'},
 replyOwner:String,replyLeaseUntil:Date,replyAttempts:{type:Number,default:0},replyStartedAt:Date,
 replyMode:String,replyError:String,replyIntent:String,
 sources:{type:[new mongoose.Schema({title:{type:String,maxlength:200},url:{type:String,maxlength:1000}},{_id:false})],default:undefined},
 noticeState:{type:String,enum:['none','pending','done'],default:'none'},
 noticeUrgent:{type:Boolean,default:false},noticeEvent:String,
 expiresAt:{type:Date,default:()=>new Date(Date.now()+90*86400000),index:{expires:0}}
},{timestamps:true});
schema.index({conversation:1,createdAt:1});
schema.index({clientKey:1},{unique:true,sparse:true});
schema.index({replyFor:1},{unique:true,sparse:true});
schema.index({replyState:1,replyLeaseUntil:1,createdAt:1});
schema.index({noticeState:1,createdAt:1});
module.exports=mongoose.models.SupportMessage||mongoose.model('SupportMessage',schema);
