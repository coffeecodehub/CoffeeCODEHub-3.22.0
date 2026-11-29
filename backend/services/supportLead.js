// Create a durable, non-duplicated contact lead from a new support conversation.
const Lead=require('../models/Lead');
const {validEmail}=require('../utils/validation');
const safe=(v,max=500)=>typeof v==='string'?v.replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max):'';
function publicPage(value){
 try{
  const url=new URL(value);
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return '';
  return url.origin+url.pathname;
 }catch{return '';}
}
function contactPayload(input={}){
 const name=safe(input.name,120),email=safe(input.email,254).toLowerCase(),phone=safe(input.phone,40),pageUrl=safe(input.pageUrl,600);
 if(!email||!validEmail(email)||String(input.email||'').length>254)throw Object.assign(new Error('Enter a valid email address before opening chat.'),{status:422});
 const digits=phone.replace(/\D/g,'');
 if(!phone||!/^\+?[\d\s().-]{9,40}$/.test(phone)||digits.length<9||digits.length>15||String(input.phone||'').length>40)throw Object.assign(new Error('Enter a valid WhatsApp number (include country code for international numbers).'),{status:422});
 if(String(input.name||'').length>120||String(input.pageUrl||'').length>600)throw Object.assign(new Error('Contact details are too long.'),{status:422});
 return {name,email,phone,pageUrl:publicPage(pageUrl)};
}
async function saveSupportLead(conversation){
 const id=String(conversation._id);
 const record={requestId:`CCH-CHAT-${id.slice(-12).toUpperCase()}`,supportConversation:conversation._id,source:'support',
  clientName:conversation.name||'Website visitor',email:conversation.email,phone:conversation.phone,selectedService:'Website support chat',
  projectScopeDetails:'Visitor opened an AI/human support chat. Review Support Inbox for their questions and the conversation.',
  consentAt:conversation.consentAt,formData:{pageUrl:conversation.pageUrl,contactSource:'support-pre-chat',email:conversation.email,
   whatsappNumber:conversation.phone,submittedAt:new Date().toISOString()}};
 return Lead.findOneAndUpdate({supportConversation:conversation._id},{$setOnInsert:record},{upsert:true,returnDocument:'after',runValidators:true,setDefaultsOnInsert:true});
}
async function updateSupportLead(conversation,message){
 const content=safe(message,2000);if(!content)return;
 return Lead.updateOne({supportConversation:conversation._id},{$set:{projectScopeDetails:content,'formData.lastVisitorMessageAt':new Date().toISOString()}});
}
module.exports={contactPayload,saveSupportLead,updateSupportLead};
