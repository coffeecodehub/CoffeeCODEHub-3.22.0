"use strict";
// A small, bounded public-web reader. DNS is checked then pinned to the request to prevent rebinding.
const dns=require('node:dns').promises,net=require('node:net'),http=require('node:http'),https=require('node:https');
const blocked=new net.BlockList();
for(const [a,b] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['192.0.0.0',24],['192.0.2.0',24],['198.18.0.0',15],['198.51.100.0',24],['203.0.113.0',24],['224.0.0.0',3]])blocked.addSubnet(a,b,'ipv4');
for(const [a,b] of [['2001::',23],['2001:db8::',32],['2002::',16],['3fff::',20]])blocked.addSubnet(a,b,'ipv6');
const ipv6Internet=new net.BlockList();ipv6Internet.addSubnet('2000::',3,'ipv6');
function publicAddress(address){const family=net.isIP(address);return family===4?!blocked.check(address,'ipv4'):family===6?ipv6Internet.check(address,'ipv6')&&!blocked.check(address,'ipv6'):false;}
function normalizePublicUrl(value){
 if(typeof value!=='string'||value.length>1600)throw new Error('Use a public HTTP(S) website URL.');
 let url;try{url=new URL(/^[a-z][a-z\d+.-]*:/i.test(value.trim())?value.trim():`https://${value.trim()}`);}catch{throw new Error('Website URL is invalid.');}
 const host=url.hostname.replace(/^\[|\]$/g,'').toLowerCase();
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.port&&!['80','443'].includes(url.port)||!host.includes('.')&&!net.isIP(host)||/(^|\.)(localhost|local|internal|test|invalid|example|onion)$/.test(host)||net.isIP(host)&&!publicAddress(host))throw new Error('Only public websites on standard HTTP(S) ports are allowed. Private/local addresses are blocked.');
 url.hash='';if(url.search)throw new Error('Add the public website without query parameters.');return url;
}
function sameSite(a,b){const key=x=>new URL(x).hostname.toLowerCase().replace(/^www\./,'');return key(a)===key(b);}
async function checkedAddresses(host,lookup=dns.lookup){
 if(net.isIP(host)){if(!publicAddress(host))throw new Error('Private address blocked.');return [{address:host,family:net.isIP(host)}];}
 let timer;try{const addresses=await Promise.race([lookup(host,{all:true,verbatim:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('DNS lookup timed out.')),5000);})]);
  if(!addresses.length||addresses.some(x=>!publicAddress(x.address)))throw new Error('Website resolved to a private/reserved address and was blocked.');return addresses;
 }finally{clearTimeout(timer);}
}
async function requestPublic(value,{method='GET',body='',timeout=12000,maxBytes=600000,redirects=2,lookup=dns.lookup,requester,onRedirect}={}){
 const url=normalizePublicUrl(String(value));const addresses=await checkedAddresses(url.hostname.replace(/^\[|\]$/g,''),lookup);
 const chosen=addresses.find(x=>x.family===4)||addresses[0];
 const response=await new Promise((resolve,reject)=>{
  let settled=false,total=0,timer;const done=(err,data)=>{if(settled)return;settled=true;clearTimeout(timer);err?reject(err):resolve(data);};
  const transport=requester||(url.protocol==='https:'?https.request:http.request);
  const req=transport(url,{method,agent:false,lookup:(_host,options,callback)=>options?.all?callback(null,[chosen]):callback(null,chosen.address,chosen.family),headers:{'User-Agent':'CoffeeCODEHubResearch/2.0 (+https://www.coffeecodehub.com/)','Accept':method==='POST'?'application/json':'text/html,text/plain;q=0.9','Accept-Encoding':'identity',...(method==='POST'?{'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(body)}:{})}},res=>{
   const chunks=[];if(Number(res.headers['content-length'])>maxBytes){res.destroy();req.destroy();return done(new Error('Website response is too large.'));}
   if(res.headers['content-encoding']&&res.headers['content-encoding']!=='identity'){res.destroy();return done(new Error('Compressed response not accepted by this bounded reader.'));}
   res.on('data',chunk=>{total+=chunk.length;if(total>maxBytes){res.destroy();req.destroy();done(new Error('Website response exceeded the byte limit.'));}else chunks.push(chunk);});
   res.on('end',()=>done(null,{status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString('utf8'),url:url.href}));
   res.on('error',e=>done(e));res.on('aborted',()=>done(new Error('Website response was interrupted.')));
  });
  timer=setTimeout(()=>{req.destroy();done(new Error('Public website request timed out.'));},timeout);
  req.on('error',e=>done(e));if(body)req.write(body);req.end();
 });
 if([301,302,303,307,308].includes(response.status)){
  if(redirects<=0)throw new Error('Too many redirects.');
  const next=new URL(response.headers.location||'',url);
  if(!sameSite(url,next)||url.protocol==='https:'&&next.protocol!=='https:')throw new Error('Cross-site or HTTPS downgrade redirect requires manual review.');
  if(onRedirect)await onRedirect(next.href,url.href);
  return requestPublic(next.href,{method:response.status===303?'GET':method,body:response.status===303?'':body,timeout,maxBytes,redirects:redirects-1,lookup,requester,onRedirect});
 }
 return response;
}
function robotsDecision(text,path,agent='coffeecodehubresearch'){
 const groups=[];let group=null,directives=false;
 for(const line of String(text).split(/\r?\n/)){
  const cleaned=line.replace(/#.*$/,'').trim(),m=cleaned.match(/^([^:]+):\s*(.*)$/);if(!m)continue;
  const key=m[1].trim().toLowerCase(),value=m[2].trim();
  if(key==='user-agent'){if(!group||directives){group={agents:[],rules:[],delay:0};groups.push(group);directives=false;}group.agents.push(value.toLowerCase());}
  else if(group&&['allow','disallow','crawl-delay'].includes(key)){directives=true;if(key==='crawl-delay')group.delay=Number(value)||0;else if(value)group.rules.push({allow:key==='allow',value});}
 }
 const exact=groups.filter(g=>g.agents.some(a=>a!=='*'&&agent.includes(a)));
 const chosen=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 const rules=chosen.flatMap(g=>g.rules).filter(r=>{const tail=r.value.endsWith('$')?'$':'';const body=tail?r.value.slice(0,-1):r.value;const re=body.split('*').map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('.*');try{return new RegExp('^'+re+tail).test(path);}catch{return !r.allow;}}).sort((a,b)=>b.value.length-a.value.length||Number(b.allow)-Number(a.allow));
 return {allowed:!rules.length||rules[0].allow,delaySeconds:Math.max(0,...chosen.map(g=>g.delay))};
}
module.exports={publicAddress,normalizePublicUrl,sameSite,checkedAddresses,requestPublic,robotsDecision};
