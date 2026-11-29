const r=require('express').Router();
const auth=require('../middleware/auth');
const Site=require('../models/SiteSettings');
const Home=require('../models/Homepage');
const {brandLogo}=require('../services/documentAssets');
const {DEFAULT_CERTIFICATE_SETTINGS}=require('../services/certificateService');
const {DEFAULT_FEATURE_FLAGS,normalizeFeatureFlags}=require('../services/featureFlagsService');

const SOCIAL_KEYS=['facebook','instagram','linkedin','twitter','tiktok','youtube','whatsapp','github','telegram','discord','pinterest','threads','snapchat','reddit'];
const DEFAULT_NAV=[
  {label:'Home',path:'/',displayOrder:0},
  {label:'About',path:'/about',displayOrder:1},
  {label:'Services',path:'/services',displayOrder:2},
  {label:'Projects',path:'/projects',displayOrder:3},
  {label:'Blog',path:'/blog',displayOrder:4},
  {label:'Team',path:'/team',displayOrder:5},
  {label:'Portal',path:'/application',displayOrder:6},
  {label:'Reviews',path:'/review',displayOrder:7},
  {label:'Contact',path:'/contact',displayOrder:8}
];

function normalizeNavigation(input){
  const incoming=Array.isArray(input)?input:[];
  const byPath=new Map(incoming.filter(x=>x&&x.path).map(x=>[x.path,x]));
  return DEFAULT_NAV.map((item,index)=>{
    const current=byPath.get(item.path);
    return current ? {...item,...current,displayOrder:index} : {...item};
  }).sort((a,b)=>(a.displayOrder??0)-(b.displayOrder??0));
}

function sanitizeSocialLinks(input){
  const out={};
  for(const key of SOCIAL_KEYS){
    const value=input?.[key];
    out[key]=typeof value==='string'?value.trim():'';
  }
  return out;
}

function normalizeCertificateSettings(input={}){
  return {
    ...DEFAULT_CERTIFICATE_SETTINGS,
    ...input,
    stampImage:!input?.stampImage||/\/coffeecodehub-stamp(?:-v3[67])?\.png$/.test(input.stampImage)?DEFAULT_CERTIFICATE_SETTINGS.stampImage:input.stampImage,
    ceoName:String(input?.ceoName||DEFAULT_CERTIFICATE_SETTINGS.ceoName).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoName,
    ceoTitle:String(input?.ceoTitle||DEFAULT_CERTIFICATE_SETTINGS.ceoTitle).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoTitle,
    ceoSignatureImage:String(input?.ceoSignatureImage||DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage).trim()||DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage,
    founderName:String(input?.founderName||DEFAULT_CERTIFICATE_SETTINGS.founderName).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderName,
    founderTitle:String(input?.founderTitle||DEFAULT_CERTIFICATE_SETTINGS.founderTitle).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderTitle,
    founderSignatureImage:String(input?.founderSignatureImage||DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage).trim()||DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage,
  };
}
function normalizeSettings(data={}){
  const next={...data};
  if(next.brandVersion!=='approved-wordmark-v37'){next.logo='/brand/coffeecodehub-wordmark-v37.png';next.favicon='/brand/favicon-v37.png';next.defaultOgImage='/brand/social-card-v37.png';next.brandVersion='approved-wordmark-v37';}
  else next.logo=brandLogo(next.logo);
  next.navigation=normalizeNavigation(next.navigation);
  next.socialLinks=sanitizeSocialLinks(next.socialLinks);
  next.featureFlags=normalizeFeatureFlags(next.featureFlags||DEFAULT_FEATURE_FLAGS);
  return next;
}

r.get('/admin',auth,async(req,res)=>{
  try{
    const data=normalizeSettings(await Site.findOne({key:'global'}).lean()||{});
    data.certificateSettings=normalizeCertificateSettings(data.certificateSettings||{});
    res.json({success:true,data});
  }catch(e){res.status(500).json({success:false,message:'Unable to load site settings'});}
});

r.get('/',async(req,res)=>{
  try{
    const data=normalizeSettings(await Site.findOne({key:'global'}).lean()||{});
    // Certificate signatures/stamp URLs are administrative assets and must never be exposed by the public settings endpoint.
    delete data.certificateSettings;
    res.json({success:true,data});
  }catch(e){res.status(500).json({success:false,message:'Unable to load site settings'});}
});

r.put('/',auth,async(req,res)=>{
  try{
    const body=req.body||{};
    const allowed=['companyName','logo','favicon','tagline','heroTitle','heroSubtitle','heroDescription','heroImage','phone','whatsapp','email','address','mapUrl','footerDescription','copyrightText','defaultSeoTitle','defaultSeoDescription','defaultOgImage'];
    const set={};
    for(const key of allowed) if(Object.prototype.hasOwnProperty.call(body,key)) set[key]=body[key];
    if(Object.prototype.hasOwnProperty.call(body,'socialLinks')) set.socialLinks=sanitizeSocialLinks(body.socialLinks);
    if(Object.prototype.hasOwnProperty.call(body,'navigation')) set.navigation=normalizeNavigation(body.navigation);
    if(Object.prototype.hasOwnProperty.call(body,'featureFlags')) set.featureFlags=normalizeFeatureFlags(body.featureFlags);
    if(Object.prototype.hasOwnProperty.call(body,'certificateSettings')) set.certificateSettings = {
      companyDisplayName: 'coffeeCODEhub',
      subtitle: String(body.certificateSettings?.subtitle || 'Certificate of Appreciation').trim(),
      watermarkText: 'coffeeCODEhub',
      ceoName: String(body.certificateSettings?.ceoName || DEFAULT_CERTIFICATE_SETTINGS.ceoName).trim() || DEFAULT_CERTIFICATE_SETTINGS.ceoName,
      ceoTitle: String(body.certificateSettings?.ceoTitle || DEFAULT_CERTIFICATE_SETTINGS.ceoTitle).trim() || DEFAULT_CERTIFICATE_SETTINGS.ceoTitle,
      ceoSignatureImage: String(body.certificateSettings?.ceoSignatureImage || DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage).trim() || DEFAULT_CERTIFICATE_SETTINGS.ceoSignatureImage,
      founderName: String(body.certificateSettings?.founderName || DEFAULT_CERTIFICATE_SETTINGS.founderName).trim() || DEFAULT_CERTIFICATE_SETTINGS.founderName,
      founderTitle: String(body.certificateSettings?.founderTitle || DEFAULT_CERTIFICATE_SETTINGS.founderTitle).trim() || DEFAULT_CERTIFICATE_SETTINGS.founderTitle,
      founderSignatureImage: String(body.certificateSettings?.founderSignatureImage || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage).trim() || DEFAULT_CERTIFICATE_SETTINGS.founderSignatureImage,
      stampImage: String(body.certificateSettings?.stampImage || DEFAULT_CERTIFICATE_SETTINGS.stampImage).trim() || DEFAULT_CERTIFICATE_SETTINGS.stampImage,
      stampEnabled: body.certificateSettings?.stampEnabled !== false,
    };
    if(Object.prototype.hasOwnProperty.call(body,'logo')) set.brandVersion='approved-wordmark-v37';
    set.key='global';
    const data=await Site.findOneAndUpdate({key:'global'},{$set:set},{returnDocument:'after',upsert:true,setDefaultsOnInsert:true}).lean();
    data.navigation=normalizeNavigation(data.navigation);
    data.socialLinks=sanitizeSocialLinks(data.socialLinks);
    res.json({success:true,data});
  }catch(e){console.error('Settings update error:',e);res.status(500).json({success:false,message:e.message||'Unable to save site settings'});}
});

r.get('/homepage/admin',auth,async(req,res,next)=>{try{res.json({success:true,data:await Home.findOne({key:'home'}).lean()||{}});}catch(e){next(e);}});
r.get('/homepage',async(req,res,next)=>{try{const data=require('../services/publicHomepage').publicHomepage(await Home.findOne({key:'home'}).lean()||{});res.json({success:true,data});}catch(e){next(e);}});
r.put('/homepage',auth,async(req,res,next)=>{try{
 const set={key:'home'};for(const key of ['hero','stats','about','mediaShowcase','process','whyUs','finalCta'])if(Object.prototype.hasOwnProperty.call(req.body||{},key))set[key]=req.body[key];
 if(set.mediaShowcase?.items?.length>20)return res.status(422).json({success:false,message:'Keep the showcase to 20 videos or fewer.'});
 const data=await Home.findOneAndUpdate({key:'home'},{$set:set},{returnDocument:'after',upsert:true,setDefaultsOnInsert:true,runValidators:true});res.json({success:true,data});
 }catch(e){next(e);}});

module.exports=r;
