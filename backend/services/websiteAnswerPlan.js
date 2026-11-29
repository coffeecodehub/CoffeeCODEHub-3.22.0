"use strict";
const serviceGuide=require('./supportServiceGuide');
const {facetFor}=require('./supportDialogue');
const pricing=/\b(price|prices|pricing|cost|costs|budget|quote|quotation|estimates?|how much|charges?|fees?|rates?|qeemat|keemat|kimat|kitn[ae])\b|قیمت/i;
const timeline=/\b(?:schedule|how long|how soon|how much time|timeline|duration|turnaround|delivery time|kitn\w* (?:din|waqt))\b|کتن[اےی]\s*(?:دن|وقت)/i;
const meetingDeferred=/(?:not|don't|do not|cannot|can't|no need|not ready|rather not|without|before).{0,55}(?:meeting|call|schedule|book|consultation)|(?:meeting|call|consultation).{0,40}(?:not yet|later|another time|not now)|(?:abhi|filhal).{0,25}(?:meeting|call).{0,15}(?:nahi|nae|nahin)/i;
const commerce=/e[ -]?commerce|online (?:store|shop)|checkout|woocommerce|shopify/i;
const placeholder=/add the complete|client-approved case study from|replace (?:this|with)|lorem ipsum|placeholder|update this (?:text|content)|coming soon/i;
function normalize(s){return String(s||'').toLowerCase().replace(/e[ -]commerce/g,'ecommerce').replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
function cleanAnswerText(value,max=1000){
 const seen=new Set(),out=[];
 for(const sentence of String(value||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').split(/(?<=[.!?])\s+/)){
  const x=sentence.trim(),key=normalize(x);if(!key||placeholder.test(x)||seen.has(key))continue;
  seen.add(key);out.push(x);
 }
 const text=out.join(' ');if(text.length<=max)return text;
 const cut=text.lastIndexOf('. ',max);return cut>max/2?text.slice(0,cut+1):text.slice(0,max).replace(/\s+\S*$/,'')+'…';
}
function serviceMenuQuestion(question){
 const parts=question.split(/[?.!؟]+/).map(s=>s.trim()).filter(Boolean);
 const q=parts.at(-1)||'';
 return /^(?:what|which) (?:digital )?services (?:do you|does coffeecodehub) (?:have|offer|provide)$/i.test(q)||
  /^(?:(?:what|which) services (?:are (?:available|there)|can i (?:request|get))|what (?:do you|does coffeecodehub) (?:do|offer|provide)|(?:your |all |list (?:your )?)?services|what are your (?:digital )?services)$/i.test(q)||
  /(?:kya|kia|kiya|kaun si|kon si).{0,18}(?:services|khidmat|sahulat)|(?:services|khidmat|sahulat).{0,18}(?:kia|kya|kon si)|کون سی خدمات/i.test(q);
}
function requestsMeeting(question){
 const text=String(question).normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim();
 if(meetingDeferred.test(text)||/\b(?:not|never|don.t|do not)\b.{0,18}\bmeet\b|\bno (?:meeting|call|consultation)\b/.test(text)||/\b(?:meeting|meet|call|consultation|mulaqat)\b.{0,24}\b(?:nahi|nahin|nae|mat|avoid|cancel)\b|\b(?:cancel|decline|avoid)\b.{0,30}\b(?:meeting|call|consultation)\b|(?:میٹنگ|ملاقات).{0,16}(?:نہیں|منسوخ)/u.test(text))return false;
 // A description of how the visitor's product works is not a request to involve our team.
 const productFeature=/\b(?:where|let|lets|allow|allows|enable|enables|so that|so)\b.{0,40}\b(?:customers?|users?|patients?|visitors?|clients?|members?|people|developers?)\b|\b(?:customers?|users?|patients?|visitors?|clients?|members?)\b.{0,32}\b(?:meet|book|schedule|arrange|request)\b|\b(?:app|website|site|portal|platform|system|feature)\s+(?:for|to|where)\b.{0,45}\b(?:meet|meeting|book|schedule|call)\b/i;
 if(productFeature.test(text)||/\b(?:recap|summary|agenda|transcript|minutes)\b.{0,26}\b(?:meeting|call)\b|\b(?:meeting|call)\b.{0,28}\b(?:covered|recap|minutes|recording|transcript|last week|yesterday)\b/.test(text))return false;
 const normalized=text.replace(/\b(?:develper|devloper|devoloper|devlopment|develpment)\b/g,'developer');
 const teamTarget=/\b(?:meeting|meet|call|appointment|consultation)\s+(?:up\s+)?(?:with\s+)?(?:(?:your|you|the|a|an|our|development|developer|dev|engineering|technical)\s+){0,4}(?:developers?|engineers?|team)\b/;
 if(/\b(?:discussed|remember|summary|find out what|know what happened)\b.{0,36}\bmeeting\b/.test(normalized))return false;
 if(teamTarget.test(normalized)&&/^(?:(?:hi|hello|please|hey)[,! ]+)*(?:(?:how|when|where)\s+(?:(?:do|can|could|may)\s+)?(?:i|we)|(?:can|could|may|shall)\s+(?:i|we|you)|(?:i|we)(?:'d|\s+would)?\s+(?:like|want|need|wish)|(?:let's|please|arrange|book|schedule|request|meet|meeting))\b/.test(normalized))return true;
 if(/\b(?:developer|team)\s+s[ae]y?\s+(?:meeting|call|mulaqat)\s+(?:kaise|kesay|kese|kesy)\b|\b(?:meeting|call|mulaqat)\b.{0,20}\b(?:krni|karni|karna|krna|chahiye|chahye|chaiye|chahie|chahiay|chahte|chahta|chahti)\b|\b(?:developer|team)\s+se\s+(?:milna|milni)\b/.test(normalized))return true;
 // Scheduling functionality is a product requirement. A calendar handoff needs an invitation or request.
 if(/\b(?:book|schedule|arrange|have|request|set up|fix|join)\s+(?:(?:me|us|you|a|an|the|our|my|quick|brief|short|free|discovery|introductory|online|project|consultation|video|phone)\s+){0,4}(?:call|meeting|consultation|appointment)\b/i.test(question)){
  if(/\b(?:customers?|users?|patients?|visitors?|clients?)\b.{0,45}\b(?:book|schedule|arrange)\b|\b(?:website|app|system|feature|platform)\b.{0,45}\b(?:book|schedule)\b/i.test(question)&&!/\b(?:with you|with your team)\b/i.test(question))return false;
  return true;
 }
 return /^(?:(?:can|could) (?:i|we) |i(?:'d| would)? (?:like|want|need) (?:to |a |an )?|let['’]?s |request (?:a |an )?)?(?:a |an )?(?:meeting|consultation|appointment|meet (?:you|your team))(?: please| with (?:you|your team))?[.?!\s]*$/i.test(question.trim())||
  /\b(?:meeting|consultation|call)\s+(?:(?:book|schedule|fix|arrange)\s+)?(?:kar|kr|chahiye|chaiye|rakh|karein)\w*/i.test(question)||
  /(?:میٹنگ|ملاقات).{0,18}(?:چاہیے|کریں|کرنا|رکھیں|بک)/u.test(question);
}
function serviceScope(question,history,documents){
 const key=serviceGuide.topic(question,history);
 if(!key)return null;
 const service=serviceGuide.services.find(s=>s.key===key);
 if(!service)return null;
 const slugs=new Set([service.slug,...(service.aliases||[])]);
 const serviceUrls=new Set(documents.filter(d=>d.kind==='services'&&normalize(d.title)===normalize(service.title)).map(d=>d.url));
 return documents.filter(d=>serviceUrls.has(d.url)||slugs.has((d.url||'').split('/services/')[1])||
  d.kind==='faq'&&!d.url&&serviceGuide.keyFor(d.title)===key);
}
function mernScope(question,history){
 if(serviceGuide.keyFor(question))return /\bmern\b/i.test(question);
 const prev=[...history].reverse().find(row=>['visitor','user'].includes(row.role)&&serviceGuide.keyFor(row.text||row.content));
 return /\bmern\b/i.test(prev?.text||prev?.content||'');
}
function relevantCandidates(question,history,documents){
 const q=normalize(question),exact=documents.filter(d=>normalize(d.title)===q);
 if(exact.length)return exact;
 const facet=facetFor(question);
 // Specific business policies require evidence for that policy. A shared word
 // such as "support" or "software" is not evidence for a Sunday schedule or SOC 2.
 const hours=/\b(?:sundays?|saturdays?|weekends?|weekdays?|opening hours|office hours|business hours|support hours|24[ /-]?7|24 hours)\b/i.exec(question);
 if(hours){
  const day=/^sunday/i.test(hours[0])?/\bsundays?\b|\bweekends?\b|24[ /-]?7/i:
   /^saturday/i.test(hours[0])?/\bsaturdays?\b|\bweekends?\b|24[ /-]?7/i:
   /^24/i.test(hours[0])?/\b24[ /-]?7\b|\b24 hours\b|around the clock/i:
   /\b(?:opening hours|office hours|business hours|support hours|weekends?|weekdays?|saturdays?|sundays?)\b|24[ /-]?7/i;
  return documents.filter(d=>day.test(d.title+' '+d.text));
 }
 const certification=/\b(?:soc\s*2|iso\s*27001|hipaa|pci\s*dss|gdpr|certified|certification|accreditation)\b/i.exec(question);
 if(certification){
  const key=certification[0].toLowerCase().replace(/\s+/g,'');
  const generic=/^certif|accredit/.test(key);
  return documents.filter(d=>generic?/\b(?:certified|certification|accredited|accreditation)\b/i.test(d.title+' '+d.text):normalize(d.title+' '+d.text).replace(/\s+/g,'').includes(key));
 }
 if(facet==='policy'){
  const policy=/refund|return.{0,12}money|رقم.*واپس/i.test(question)?/refund|money.back|رقم.*واپس/i:/discount|offer|promotion|رعایت/i;
  return documents.filter(d=>policy.test(d.title+' '+d.text));
 }
 if(facet==='company'){
  const roles=/\bchief executive officer\b|\bceo\b/i.test(q)?/\bceo\b|chief executive officer/i:
   /co.?founder|founder|founded/i.test(q)?/\bfounded\b|\bfounders?\b/i:/\bowner\b|ownership|established in/i;
  return documents.filter(d=>['team','about','faq'].includes(d.kind)&&roles.test(d.title+' '+d.text));
 }
 const scope=serviceScope(question,history,documents);
 if(facet==='payments')return (scope||documents).filter(d=>['services','faq'].includes(d.kind)&&/\b(?:payments?|checkout|gateways?)\b/i.test(d.title+' '+d.text));
 if(timeline.test(question)||facet==='timeline'){
  const rows=(scope||[]).filter(d=>d.kind==='timeline');
  if(rows.length)return rows;
  if(scope)return scope.filter(d=>d.kind==='faq'&&timeline.test(d.title));
 }
 if(pricing.test(question)||facet==='pricing'){
  const rows=scope||documents.filter(d=>d.kind==='faq'&&!d.url);
  const prices=rows.filter(d=>(d.kind==='faq'||d.kind==='services')&&pricing.test(d.title));
  if(mernScope(question,history)){
   const stackPrices=prices.filter(d=>/\bmern\b/i.test(d.title+' '+d.text));
   if(stackPrices.length)return stackPrices;
   // A different stack's package rate must never become a MERN quotation.
   return prices.filter(d=>!/\b(?:wordpress|shopify|wix|squarespace|laravel|woocommerce|next\.?js)\b|[$£€₨₹]|\b(?:rs\.?|pkr|usd|gbp|eur)\s*\d|\d\s*(?:pkr|usd|gbp|eur|rupees?|dollars?)\b/i.test(d.title+' '+d.text));
  }
  return prices;
 }
 if(commerce.test(question)){
  const rows=scope||documents;
  const exactTopic=rows.filter(d=>d.kind==='faq'&&commerce.test(d.title));
  if(exactTopic.length)return exactTopic;
  return rows.filter(d=>['faq','services'].includes(d.kind)&&commerce.test(d.text));
 }
 if(/\b(?:about|who is|tell me about)\b.*coffeecodehub|\b(?:company|agency) (?:background|story|mission)\b/i.test(question))return documents.filter(d=>d.kind==='about');
 if(facet==='contact'&&!serviceGuide.keyFor(question)){
  const channel=/email|e-mail|ایمیل|ای میل/i.test(question)?/email/i:
   /phone|whatsapp|number|نمبر|واٹس/i.test(question)?/phone|whatsapp/i:
   /address|office|location|پتہ/i.test(question)?/address/i:null;
  const contacts=documents.filter(d=>d.kind==='contact'&&(!channel||channel.test(d.title+' '+d.text)));
  return contacts;
 }
 if(facet==='portfolio')return documents.filter(d=>d.kind==='portfolio');
 if(scope&&serviceGuide.keyFor(question)&&scope.length===0)return [];
 return null;
}
function compose(question,selected,copy,{lang='en'}={}){
 const pieces=[],used=[],seen=new Set();let size=0;
 for(const doc of selected){
  const part=cleanAnswerText(doc.text,850);const norm=normalize(part);
  if(!part||seen.has(norm)||pieces.some(p=>normalize(p).includes(norm)))continue;
  seen.add(norm);if(size+part.length>1300)continue;pieces.push(part);used.push(doc);size+=part.length;
 }
 if(!pieces.length)return {text:copy.missing,used:[],intent:'unknown'};
 let text=pieces.join('\n\n');
 const menu=used.find(d=>d.kind==='service-menu');
 if(menu){text=(lang==='en'?'CoffeeCODEHub offers ':'CoffeeCODEHub ki services: ')+cleanAnswerText(menu.text)+'.';}
 else if(commerce.test(question)&&lang==='en'){
  // Only assert e-commerce scope when the selected approved text explicitly discusses it.
  if(used.some(d=>commerce.test(d.title+' '+d.text)))text='We can discuss an e-commerce solution around your requirements.\n\n'+text+'\n\nHow many products will you sell, and which payment and shipping options do you need?';
 }
 return {text,used,intent:menu?'service-menu':used[0].kind==='timeline'?'timeline':pricing.test(question)||facetFor(question)==='pricing'?'pricing':used[0].kind};
}
module.exports={mernScope,pricing,timeline,requestsMeeting,serviceMenuQuestion,meetingDeferred,commerce,placeholder,normalize,cleanAnswerText,relevantCandidates,compose};
