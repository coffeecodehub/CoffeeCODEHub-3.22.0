'use strict';
function visible(v){if(Array.isArray(v))return v.filter(x=>!x||typeof x!=='object'||x.isPublished!==false&&x.isActive!==false&&x.status!=='draft').map(visible);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!['_id','__v'].includes(k)).map(([k,x])=>[k,visible(x)]));return v;}
function publicHomepage(home={}){const result=Object.fromEntries(['hero','stats','about','mediaShowcase','process','whyUs','finalCta'].filter(k=>home[k]!==undefined).map(k=>[k,visible(home[k])]));if(home.mediaShowcase?.items?.length&&!result.mediaShowcase?.items?.length)result.mediaShowcase.showDefaultVideos=false;return result;}
module.exports={publicHomepage};
