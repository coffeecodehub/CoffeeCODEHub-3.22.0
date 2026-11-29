// Regenerate published website-only facts. Never export admin, applicants, secrets or private leads.
require('../config/env');
const fs=require('node:fs/promises');const path=require('node:path');
const mongoose=require('mongoose');
const clean=(s,max=1800)=>typeof s==='string'?s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,max):'';
(async()=>{
 if(!process.env.MONGO_URI)throw new Error('MONGO_URI is required to generate knowledge from CMS');
 await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:12000});
 const Service=require('../models/Service');const Project=require('../models/Project');const Blog=require('../models/Blog');const Home=require('../models/Homepage');const Site=require('../models/SiteSettings');
 const [services,projects,blogs,home,site]=await Promise.all([
  Service.find({isActive:true}).select('title shortDescription fullDescription keyFeatures technologies deliverables process faq sections').limit(60).lean(),
  Project.find({isPublished:true}).select('title shortDescription fullDescription category techStack').limit(60).lean(),
  Blog.find({status:'published'}).select('title excerpt category').limit(60).lean(),
  Home.findOne({key:'home'}).select('about -_id').lean(),
  Site.findOne({key:'global'}).select('companyName email phone whatsapp address footerDescription -_id').lean()
 ]);
 const data={updatedAt:new Date().toISOString(),
  about:clean([home?.about?.description,home?.about?.story,home?.about?.storySecondary].filter(Boolean).join(' ')),
  process:(home?.about?.process||[]).map(x=>({title:clean(x.title),description:clean(x.description)})),
  organization:clean([site?.companyName,site?.footerDescription].filter(Boolean).join(' — ')),
  contact:{email:clean(site?.email,254),phone:clean(site?.phone,40),whatsapp:clean(site?.whatsapp,40),address:clean(site?.address,300)},
  services:services.map(s=>({title:clean(s.title,140),description:clean([s.shortDescription,s.fullDescription,s.keyFeatures?.join(', '),s.technologies?.join(', '),s.deliverables?.join(', ')].filter(Boolean).join(' ')),sections:(s.sections||[]).filter(x=>x.isPublished!==false).map(x=>({title:clean(x.title),description:clean(x.description)}))})),
  portfolio:projects.map(p=>({title:clean(p.title),description:clean([p.shortDescription,p.fullDescription].filter(Boolean).join(' ')),category:clean(p.category)})),
  articles:blogs.map(b=>({title:clean(b.title),description:clean(b.excerpt),category:clean(b.category)})),
  faqs:[...(home?.about?.faqs||[]),...services.flatMap(s=>s.faq||[])].filter(f=>f.question&&f.answer).slice(0,40).map(f=>({question:clean(f.question),answer:clean(f.answer)}))};
 const target=path.resolve(__dirname,'../../knowledge/generated/site.json');await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,JSON.stringify(data,null,2)+'\n');
 console.log('Published website knowledge generated:',target,'services:',services.length,'projects:',projects.length,'blogs:',blogs.length);
 await mongoose.disconnect();
})().catch(e=>{console.error('Knowledge build failed:',e.message);process.exitCode=1;mongoose.disconnect().catch(()=>{});});
