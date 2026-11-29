'use strict';

// Only configured appointment pages and known public website routes become clickable in transcripts.
function bookingUrl(value){
 if(typeof value!=='string'||value.length>1000)return '';
 try{
  const url=new URL(value.trim());
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash)return '';
  const path=url.pathname;
  if(url.hostname==='calendar.google.com'&&/^\/calendar\/(?:u\/\d+\/)?appointments\/schedules\/[-\w]+\/?$/.test(path))return url.href;
  if(url.hostname==='calendar.app.google'&&/^\/[-\w]+\/?$/.test(path))return url.href;
  if(url.hostname==='calendly.com'&&/^\/[-\w]+(?:\/[-\w]+)?\/?$/.test(path))return url.href;
 }catch{}
 return '';
}
function publicSources(sources=[]){
 if(!Array.isArray(sources))return [];
 const seen=new Set(),items=[];
 for(const source of sources){
  const url=source?.url;
  if(typeof url!=='string'||url.length>1000||!/^\/(?:about|contact|team|services|(?:services|blog|projects|project)\/(?:[\w-]|%[0-9a-f]{2})+)?$/i.test(url)||seen.has(url))continue;
  if(typeof source.title!=='string'||!source.title.trim())continue;
  seen.add(url);
  items.push({title:source.title.trim().slice(0,200),url});
  if(items.length===3)break;
 }
 return items;
}
module.exports={bookingUrl,publicSources};
