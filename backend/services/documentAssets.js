const path=require('node:path');
const fs=require('node:fs/promises');
const {fail}=require('../utils/validation');
const BRAND='/brand/coffeecodehub-wordmark-v37.png';
const knownBrand=new Set(['coffeecodehub-wordmark-v36.svg','coffeecodehub-stamp-v36.png','coffeecodehub-wordmark-v37.png','coffeecodehub-mark-v36.svg','coffeecodehub-stamp-v37.png','coffeecodehub-wordmark.svg','coffeecodehub-mark.svg','coffeecodehub-stamp.png','coffeecodehub-stamp-v40.png','ceo-signature-ghaliya.png','founder-signature-hafiz.png']);
function brandLogo(value){const s=String(value||'').trim();return !s||/(?:^|\/)coffeecodehub-wordmark(?:-v3[456])?\.(?:svg|png)(?:[?#]|$)/i.test(s)||/(?:^|\/)(?:logo(?:-transparent)?|coffeecodehub-(?:logo(?:-new)?|brand-original)|certificate-wordmark|favicon-brand)\.(png|svg|webp)(?:\?|$)/i.test(s)?BRAND:s;}
function remoteAllowed(input){
 const u=new URL(input); if(u.protocol!=='https:'||u.username||u.password) return false;
 // Only explicitly trusted storage hosts, never arbitrary image URL proxying.
 const entries=(process.env.MEDIA_ALLOWED_HOSTS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 if(entries.includes(u.hostname.toLowerCase())&&(!u.port||u.port==='443'))return true;
 const cloud=process.env.CLOUDINARY_CLOUD_NAME;
 return u.hostname==='res.cloudinary.com'&&(!u.port||u.port==='443')&&!!cloud&&u.pathname.startsWith(`/${cloud}/`);
}
async function loadAsset(input,fallback=''){
 const s=String(input||fallback||'').trim(); if(!s)return null;
 if(s.startsWith('/brand/')){const name=s.slice(7);if(!knownBrand.has(name))throw fail(400,'Unrecognized bundled brand asset.');return fs.readFile(path.join(__dirname,'../assets',name));}
 let local=s;
 if(/^https?:\/\//i.test(s)){
  const u=new URL(s);const origins=[process.env.API_PUBLIC_URL,process.env.BACKEND_URL,process.env.RENDER_EXTERNAL_URL,`http://localhost:${process.env.PORT||5000}`].filter(Boolean).map(x=>new URL(x).origin);
  if(origins.includes(u.origin)&&u.pathname.startsWith('/uploads/'))local=u.pathname;
 }
 if(local.startsWith('/uploads/')){
  const name=decodeURIComponent(local.slice(9));if(!/^[A-Za-z0-9_.-]+$/.test(name)||name.includes('..'))throw fail(400,'Invalid upload filename.');
  return fs.readFile(path.join(require('./mediaConfig').mediaConfig().uploadDir,name));
 }
 if(!remoteAllowed(s))throw fail(400,'This document image host is not trusted. Upload the image in admin or configure MEDIA_ALLOWED_HOSTS.');
 const response=await fetch(s,{signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!response.ok)throw fail(400,'Unable to download the selected document image.');
 if(Number(response.headers.get('content-length')||0)>8*1024*1024)throw fail(400,'Document image exceeds 8 MB.');
 let total=0;const chunks=[];for await(const chunk of response.body){total+=chunk.length;if(total>8*1024*1024)throw fail(400,'Document image exceeds 8 MB.');chunks.push(chunk);}
 return Buffer.concat(chunks);
}
module.exports={BRAND,brandLogo,remoteAllowed,loadAsset};
