const {Schema}=require('mongoose');
// Plain-text blocks only. Uploaded media URLs are rendered as image/video, never as HTML.
module.exports=new Schema({
 title:{type:String,trim:true,maxLength:140,required:true},
 description:{type:String,trim:true,maxLength:2200,required:true},
 image:{type:String,trim:true,maxLength:1200,default:''},
 video:{type:String,trim:true,maxLength:1200,default:''},
 mediaAlt:{type:String,trim:true,maxLength:180,default:''},
 layout:{type:String,enum:['image-left','image-right','full'],default:'image-right'},
 isPublished:{type:Boolean,default:true},
 displayOrder:{type:Number,default:0}
},{_id:false});
