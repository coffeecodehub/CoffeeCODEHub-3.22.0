// Only published/public website content enters the assistant's context.
// No applicant records, credentials, admin settings or private documents are read.
const {whatsappConfig}=require('./whatsappService');
const plain=(value,max=700)=>typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
const DEFAULT_SERVICES=['Web Development','Software Development','Mobile App Development','UI/UX Design','WordPress Development','E-commerce Development','Digital Marketing','Branding & Strategy'];
function buildKnowledge({site={},home={},services=[],knowledgeItems=[]}={}){
 const published=services.filter(x=>x&&x.isActive!==false).slice(0,20);
 return {
  company:'coffeeCODEhub',country:'Pakistan',whatsapp:whatsappConfig().recipient,
  email:plain(site.email,254),address:plain(site.address,250),
  introduction:plain(home.about?.description||site.footerDescription||'We design and build websites, applications, software and digital experiences.'),
  services:published.length?published.map(x=>({title:plain(x.title,120),description:plain(x.shortDescription,400),technologies:(x.technologies||[]).slice(0,10).map(v=>plain(v,50))})):DEFAULT_SERVICES.map(title=>({title})),
  faqs:(home.about?.faqs||[]).slice(0,12).map(x=>({question:plain(x.question,180),answer:plain(x.answer,500)})),
  knowledgeItems:knowledgeItems.filter(x=>x&&x.isPublished!==false).slice(0,100).map(x=>({question:plain(x.question,240),answer:plain(x.answer,1800),tags:(x.tags||[]).slice(0,12).map(t=>plain(t,45))})),
  process:'Discovery, scope agreement, design, development, review, launch and handover. Prices and delivery dates require team confirmation.',
  applications:'Join from /team to submit your application details. The quiz is accessible from the private /application portal only while the admin has enabled assessments. Certificate requests appear only when enabled; issuance always requires admin review.',
  handoff:'Collect the eleven inquiry fields, show an editable review, then send confirmed details directly to the configured business WhatsApp. No admin-panel lead is created. Never say sent or delivered from a chat answer; only the delivery API can report it.',
  scope:'Answer legitimate website, service, design, software and project-planning questions. Explain general technical concepts accurately. Never invent company achievements, client names, availability, quotes, discounts, guarantees, account status or certificate approval.',
 };
}
let cached=null,expires=0;
async function publicKnowledge(){
 if(cached&&Date.now()<expires)return {...cached,whatsapp:whatsappConfig().recipient};
 let result=buildKnowledge();
 try{
  const mongoose=require('mongoose');
  if(mongoose.connection.readyState!==1)return result;
  const Site=require('../models/SiteSettings'),Home=require('../models/Homepage'),Service=require('../models/Service'),Knowledge=require('../models/AssistantKnowledge');
  const [site,home,services,knowledgeItems]=await Promise.all([
   Site.findOne({key:'global'}).select('email address footerDescription -_id').maxTimeMS(1000).lean(),
   Home.findOne({key:'home'}).select('about.description about.faqs -_id').maxTimeMS(1000).lean(),
   Service.find({isActive:true}).select('title shortDescription fullDescription technologies faq sections -_id').sort({displayOrder:1}).limit(20).maxTimeMS(1000).lean(),
   Knowledge.find({isPublished:true}).select('question answer tags -_id').sort({displayOrder:1}).limit(100).maxTimeMS(1000).lean(),
  ]);
  result=buildKnowledge({site:site||{},home:home||{},services:services||[],knowledgeItems:knowledgeItems||[]});
 }catch{/* Public FAQ remains available during a CMS lookup failure. */}
 cached=result;expires=Date.now()+5000;return result;
}
function invalidateKnowledge(){cached=null;expires=0;}
module.exports={buildKnowledge,publicKnowledge,invalidateKnowledge};
