"use strict";
// Only explicit public projections enter the site assistant. Never enumerate a whole document.
const crypto = require('node:crypto');
const {publicServices} = require('./serviceCatalog');
const {cleanAnswerText}=require('./websiteAnswerPlan');
const PUBLIC_ABOUT=require('../../knowledge/about-public.json');
const clean = value => String(value ?? '').replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/[\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim();
const published = x => x && x.isPublished !== false && x.isActive !== false && x.status !== 'draft';
function splitText(value, limit=700){
 const text=clean(value), result=[]; let rest=text;
 while(rest){let n=rest.length<=limit?rest.length:rest.lastIndexOf(' ',limit);if(n<limit/2&&rest.length>limit)n=limit;result.push(rest.slice(0,n).trim());rest=rest.slice(n).trim();}
 return result;
}
function compileWebsiteSources({site={},home={},services=[],faqs=[],projects=[],blogs=[],team=[]}={}){
 const docs=[];
 const savedAbout=home.about||{},about={...PUBLIC_ABOUT};
 for(const [key,value] of Object.entries(savedAbout)){if(typeof value==='string'&&value.trim()||Array.isArray(value))about[key]=value;}
 const aboutOrigin=key=>(typeof savedAbout[key]==='string'&&savedAbout[key].trim()||Array.isArray(savedAbout[key]))?'published-cms':'public-component-fallback';
 function add(title,text,url,kind,origin='published-cms'){
  for(const [index,chunk] of splitText(cleanAnswerText(clean(text),Infinity)).entries()){
   if(!chunk)continue;const id=crypto.createHash('sha256').update([kind,url,title,index,chunk].join('\n')).digest('hex').slice(0,24);
   docs.push({id,title:clean(title).slice(0,200),text:chunk,url,source:origin==='approved-support-faq'?'Admin-approved support FAQ (AI Knowledge)':origin==='public-component-fallback'?`Public page fallback: ${url}`:`Published website: ${url}`,kind,origin});
  }
 }
 function sections(values,url,kind){for(const s of values||[])if(published(s))add(s.title,s.description,url,kind);}
 add('About CoffeeCODEHub',[site.companyName,site.tagline,site.footerDescription].filter(Boolean).join('. '),'/about','about');
 // Keep the contact information identical to the public Contact page, including its defaults.
 for(const [label,value,fallback] of [
  ['Email',site.email,'coffeecodehub@gmail.com'],
  ['Phone / WhatsApp',site.phone,'0311 4909975'],
  ['Address',site.address,'Pakistan']
 ])add(`Contact CoffeeCODEHub: ${label}`,`${label}: ${value||fallback}`,'/contact','contact',value?'published-cms':'public-component-fallback');
 add('Homepage',[home.hero?.title,home.hero?.description].filter(Boolean).join('. '),'/','home');
 for(const key of ['heading','description','mission','delivery','collaboration','support','story','storySecondary','approachTitle','approachDescription','valuesIntro','handoverIntro'])add(`About: ${key}`,about[key],'/about','about',aboutOrigin(key));
 sections(home.about?.sections,'/about','about');
 add('Contact invitation',[home.finalCta?.heading,home.finalCta?.description].filter(Boolean).join('. '),'/contact','contact');
 for(const item of home.mediaShowcase?.items||[])if(published(item))add(item.title,item.description,item.placement==='services'?'/services':'/about','media-description');
 for(const item of about.faqs||[])if(published(item))add(item.question,item.answer,'/about','faq',aboutOrigin('faqs'));
 for(const item of faqs)if(published(item))add(item.question,item.answer,'','faq','approved-support-faq');
 for(const step of [...(home.process||[]),...(home.whyUs||[])])if(published(step))add(step.title,step.description,'/about','process');
 for(const step of about.process||[])if(published(step))add(step.title,step.description,'/about','process',aboutOrigin('process'));
 for(const item of about.deliverables||[])add('Handover deliverables',item,'/about','process',aboutOrigin('deliverables'));
 // Same six-service, public fallback rule as the site's service API; inactive DB rows stay excluded.
 const catalog=services===null?[]:publicServices(services);
 add('CoffeeCODEHub services',catalog.map(s=>s.title).join('; '),'/services','service-menu','public-catalog');
 for(const s of catalog){
  const url=`/services/${encodeURIComponent(s.slug)}`,origin=services.some(x=>String(x._id||'')&&x.slug===s.slug)?'published-cms':'public-catalog';
  add(s.title,[s.shortDescription,s.fullDescription].filter(Boolean).join(' '),url,'services',origin);
  add(`${s.title}: typical timeline`,[s.timeline,s.timelineNote].filter(Boolean).join(' '),url,'timeline',origin);
  for(const k of ['keyFeatures','technologies','deliverables'])add(`${s.title}: ${k}`,(s[k]||[]).join('; '),url,'services',origin);
  for(const f of s.faq||[])if(published(f))add(f.question,f.answer,url,'faq',origin);
  for(const step of s.process||[])if(published(step))add(`${s.title}: ${step.title}`,step.description,url,'process',origin);
  sections(s.sections,url,'services');
 }
 for(const pr of projects.filter(published)){
  const url=`/projects/${encodeURIComponent(pr.slug||'')}`;
  for(const key of ['shortDescription','fullDescription','challenges','solution','results','caseStudy'])add(pr.title,pr[key],url,'portfolio');
  add(`${pr.title}: technologies`,(pr.techStack||[]).join(', '),url,'portfolio');
 }
 for(const blog of blogs.filter(x=>published(x)&&x.status==='published'))add(blog.title,[blog.excerpt,blog.content].filter(Boolean).join(' '),`/blog/${encodeURIComponent(blog.slug||'')}`,'blog');
 for(const person of team.filter(published))add(person.name,[person.name,person.designation,person.bio,(person.skills||[]).join(', ')].filter(Boolean).join('. '),'/team','team');
 return [...new Map(docs.map(d=>[d.id,d])).values()];
}
let cache=null,pending=null,generation=0;
function clearWebsiteSources(){cache=null;pending=null;generation++;}
async function loadWebsiteSources({refresh=false}={}){
 if(refresh)clearWebsiteSources();
 if(cache&&Date.now()-cache.time<10000)return cache.value;
 if(pending)return pending;
 const version=generation;
 const work=(async()=>{
  const input={},warnings=[];
  let mongoose;try{mongoose=require('mongoose');}catch{mongoose={connection:{readyState:0}};}
  if(mongoose.connection.readyState!==1)warnings.push('Database unavailable: only the bundled public services and the public About and Contact defaults are indexed.');
  else {
   const tasks=[
    ['site','SiteSettings',{key:'global'},'companyName tagline footerDescription email phone address',true],
    ['home','Homepage',{key:'home'},'hero.title hero.description about process whyUs finalCta mediaShowcase',true],
    ['services','Service',{},'title slug isActive shortDescription fullDescription keyFeatures technologies deliverables process faq sections'],
    ['faqs','AssistantKnowledge',{isPublished:true},'question answer isPublished'],
    ['projects','Project',{isPublished:true},'title slug shortDescription fullDescription techStack challenges solution results caseStudy isPublished'],
    ['blogs','Blog',{status:'published'},'title slug excerpt content status'],
    ['team','TeamMember',{isActive:true},'name designation bio skills isActive']
   ];
   await Promise.all(tasks.map(async([key,name,query,projection,single])=>{
    try{
     const Model=require(`../models/${name}`);
     if(single){input[key]=await Model.findOne(query).select(projection).maxTimeMS(3000).lean()||{};return;}
     const rows=[];
     let page;
     do{
      const after=rows.length?{_id:{$gt:rows[rows.length-1]._id}}:{};
      page=await Model.find({...query,...after}).select(projection).sort({_id:1}).limit(250).maxTimeMS(3000).lean();
      rows.push(...page);
     }while(page.length===250);
     input[key]=rows;
    }catch{warnings.push(`${key}: public records could not be fully loaded.`);input[key]=key==='services'?null:single?{}:[];}
   }));
  }
  if(!input.home?.about?.description&&!input.home?.about?.heading)warnings.push('Using the same public About fallback shown on the website. Review and save your approved company content in About & Media to replace it; no company facts were invented.');
  const documents=compileWebsiteSources(input),fingerprint=crypto.createHash('sha256').update(JSON.stringify(documents)).digest('hex');
  const value={documents,fingerprint,indexedAt:new Date().toISOString(),warnings,mode:'published-website-retrieval',weightsTrained:false,counts:{documents:documents.length,publicCatalog:documents.filter(x=>x.origin==='public-catalog').length}};
  if(version===generation)cache={time:Date.now(),value};return value;
 })();pending=work;
 try{return await work;}finally{if(pending===work)pending=null;}
}
function trainingExamples(documents){
 return documents.map(d=>({messages:[{role:'system',content:'Answer only from the supplied CoffeeCODEHub published website information. Never invent prices, claims, timelines or private data. Say when information is missing.'},{role:'user',content:d.kind==='faq'?d.title:`What does CoffeeCODEHub publish about ${d.title}?`},{role:'assistant',content:d.text}],metadata:{sourceId:d.id,source:d.url||d.source,reviewRequired:true,synthetic:true}}));
}
module.exports={clean,splitText,compileWebsiteSources,loadWebsiteSources,clearWebsiteSources,trainingExamples};
