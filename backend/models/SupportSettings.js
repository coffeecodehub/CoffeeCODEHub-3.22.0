const mongoose=require('mongoose');
const schema=new mongoose.Schema({
 key:{type:String,default:'support',unique:true},
 bookingUrl:{type:String,maxlength:1000},
 humanAvailable:{type:Boolean,default:false},
 holdingMessageEnabled:{type:Boolean,default:true},
 holdingDelayMinutes:{type:Number,default:3,min:1,max:30},
 noticeThrottleMinutes:{type:Number,default:3,min:1,max:60},
 notificationEmail:{type:Boolean,default:true},
 notificationWhatsApp:{type:Boolean,default:true}
},{timestamps:true});
module.exports=mongoose.models.SupportSettings||mongoose.model('SupportSettings',schema);
