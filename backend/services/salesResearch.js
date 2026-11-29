"use strict";
const {normalizePublicUrl,requestPublic,robotsDecision,sameSite}=require('./publicResearchHttp');
const {clean}=require('./websiteSources');
const crypto=require('node:crypto');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function decode(value){return String(value||'').replace(/&#(\d+);/g,(_,n)=>{const cp=Number(n);return cp<=0x10ffff?String.fromCodePoint(cp):'';}).replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');}
function plain(html){return clean(decode(String(html).replace(/<!--[^]*?-->/g,' ').replace(/<(script|style|noscript|template)\b[^>]*>[^]*?<\/\1\s*>/gi,' ')));}
function parsePage(html,url){
 const withoutHidden=String(html).replace(/<!--[^]*?-->/g,' ').replace(/<(script|style|noscript|template)\b[^>]*>[^]*?<\/\1\s*>/gi,' ');
 const title=plain((withoutHidden.match(/<title\b[^>]*>([^]*?)<\/title>/i)||[])[1]||'').slice(0,200);
 const heading=plain((withoutHidden.match(/<h1\b[^>]*>([^]*?)<\/h1>/i)||[])[1]||'').slice(0,200);
 const text=plain(withoutHidden).slice(0,18000),links=[];
 for(const m of withoutHidden.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([^]*?)<\/a>/gi)){
  try{const href=new URL(decode(m[1]||m[2]||m[3]),url);if(['https:','http:','mailto:'].includes(href.protocol))links.push({url:href.href,label:plain(m[4]).slice(0,120)});}catch{}
 }
 const candidates=[...text.matchAll(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,63}\b/gi)].map(m=>m[0]);
 for(const link of links)if(link.url.startsWith('mailto:')){try{candidates.push(decodeURIComponent(link.url.slice(7).split('?')[0]));}catch{}}
 const emails=[...new Set(candidates.map(x=>x.toLowerCase()))].filter(x=>x.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,63}$/i.test(x)&&!/@(?:example\.(?:com|org|net)|[^@]+\.(?:test|invalid))$/.test(x)).slice(0,8);
 return {url,title,heading,text,links:links.slice(0,300),emails};
}
function analyzePages(pages,warnings=[]){
 const observations=[],contacts=[];const add=(kind,text,page,detail)=>{const id=crypto.createHash('sha256').update(kind+page.url+text).digest('hex').slice(0,16);observations.push({id,kind,text,sourceUrl:page.url,evidence:detail.slice(0,450),confidence:'observed-html',reviewRequired:true});};
 for(const page of pages){
  if(page.heading||page.title)add('business-description',`The page heading is “${page.heading||page.title}”.`,page,page.heading||page.title);
  const booking=page.links.find(l=>/book|reserv|appointment/i.test(l.label+' '+l.url));if(booking)add('booking',`A booking/reservation link was found in the checked HTML.`,page,`${booking.label} ${booking.url}`);
  const contact=page.links.find(l=>/contact|enquir|inquir|quote/i.test(l.label+' '+l.url));if(contact)add('contact',`An inquiry/contact route was found in the checked HTML.`,page,`${contact.label} ${contact.url}`);
  const shop=page.links.find(l=>/cart|checkout|shop|store/i.test(l.label+' '+l.url));if(shop)add('commerce',`A shop/cart link was found in the checked HTML.`,page,`${shop.label} ${shop.url}`);
  for(const email of page.emails)if(!contacts.some(c=>c.email===email))contacts.push({email,sourceUrl:page.url,status:'public-unverified',deliverability:'not-verified',permission:'not-assessed'});
 }
 const opportunities=[];
 const allText=pages.map(x=>x.text).join(' ');
 if(pages.length&&!observations.some(x=>x.kind==='contact')){add('contact-not-observed','No inquiry/contact link was found in the checked HTML pages.',pages[0],pages.map(x=>x.url).join(' '));opportunities.push({serviceSlug:'web-development',question:'How do new customers currently request information?',reason:'A contact link was not observed in this limited page sample.',confidence:'limited-page-observation',reviewRequired:true});}
 if(pages.length&&/salon|barber|dental|dentist|hotel|appointment|reservation/i.test(allText)&&!observations.some(x=>x.kind==='booking')){add('booking-not-observed','No booking link was found in the checked HTML pages.',pages[0],pages.map(x=>x.url).join(' '));opportunities.push({serviceSlug:'web-development',question:'Do you use an external booking tool, or handle appointments manually?',reason:'This appointment-related business did not expose a booking link in the pages checked; another system may exist.',confidence:'limited-page-observation',reviewRequired:true});}
 if(observations.some(x=>x.kind==='commerce'))opportunities.push({serviceSlug:'ui-ux-design',question:'Which part of browsing or checkout would you most like to improve?',reason:'A store/cart route was observed. This is not evidence of a conversion problem.',confidence:'observed-link-only',reviewRequired:true});
 return {businessSummary:pages[0]?.text.slice(0,1000)||'',opportunities,buyingIntent:'not-established',observations:observations.slice(0,18),contacts:contacts.slice(0,12),warnings:[...warnings,'Static HTML only: missing features may exist in JavaScript, external systems or pages not checked. No buying intent, email deliverability or outreach permission has been established.'],checkedPages:pages.map(({url,title})=>({url,title})),researchedAt:new Date().toISOString()};
}
async function researchWebsite(value,{reader=requestPublic,sleep=wait}={}){
 const start=normalizePublicUrl(value),warnings=[],pages=[];
 const policies=new Map();
 const check=async value=>{
  const url=normalizePublicUrl(value);
  if(!policies.has(url.origin)){
   const robots=await reader(new URL('/robots.txt',url).href,{maxBytes:100000});
   if(![200,404,410].includes(robots.status)||robots.status===200&&/^\s*(?:<!doctype\s+html|<html)/i.test(robots.text))throw new Error('Could not establish robots.txt access; research stopped for manual review.');
   policies.set(url.origin,robots.status===200?robots.text:'');
  }
  const decision=robotsDecision(policies.get(url.origin),url.pathname);
  if(!decision.allowed)throw new Error('robots.txt disallows this page.');
  if(decision.delaySeconds>10)throw new Error('Site requests a longer crawl delay; use a manual review.');
  await sleep(Math.max(1000,decision.delaySeconds*1000));
 };
 const read=async url=>{await check(url);const response=await reader(url,{onRedirect:next=>check(next)});if(response.status!==200)throw new Error(`Website returned HTTP ${response.status}.`);if(!/text\/html|application\/xhtml\+xml/i.test(response.headers['content-type']||''))throw new Error('Website did not return HTML.');return parsePage(response.text,response.url);};
 pages.push(await read(start.href));
 const links=pages[0].links.filter(l=>/^https?:/.test(l.url)&&sameSite(start,l.url)&&/contact|about/i.test(l.label+' '+new URL(l.url).pathname));
 for(const link of [...new Map(links.map(x=>[x.url,x])).values()].slice(0,2)){
  try{normalizePublicUrl(link.url);pages.push(await read(link.url));}catch(e){warnings.push(`Skipped related page: ${String(e.message).slice(0,160)}`);}
 }
 const result=analyzePages(pages,warnings);return {...result,name:pages[0].heading||pages[0].title||start.hostname};
}
const INDUSTRIES={salons:{label:'Salons / hairdressers',key:'shop',value:'hairdresser'},travel:{label:'Travel agencies',key:'shop',value:'travel_agency'},restaurants:{label:'Restaurants',key:'amenity',value:'restaurant'},hotels:{label:'Hotels',key:'tourism',value:'hotel'},dentists:{label:'Dentists',key:'amenity',value:'dentist'}};
const CITIES={karachi:{label:'Karachi, Pakistan (central area)',lat:24.8607,lon:67.0011,country:'PK'},lahore:{label:'Lahore, Pakistan (central area)',lat:31.5204,lon:74.3587,country:'PK'},islamabad:{label:'Islamabad, Pakistan (central area)',lat:33.6844,lon:73.0479,country:'PK'},dubai:{label:'Dubai, UAE (central area)',lat:25.2048,lon:55.2708,country:'AE'},abudhabi:{label:'Abu Dhabi, UAE (central area)',lat:24.4539,lon:54.3773,country:'AE'},london:{label:'London, UK (central area)',lat:51.5074,lon:-0.1278,country:'GB'},birmingham:{label:'Birmingham, UK (central area)',lat:52.4862,lon:-1.8904,country:'GB'},newyork:{label:'New York, USA (central area)',lat:40.7128,lon:-74.006,country:'US'},austin:{label:'Austin, USA (central area)',lat:30.2672,lon:-97.7431,country:'US'},riyadh:{label:'Riyadh, Saudi Arabia (central area)',lat:24.7136,lon:46.6753,country:'SA'},jeddah:{label:'Jeddah, Saudi Arabia (central area)',lat:21.4858,lon:39.1925,country:'SA'}};
function discoveryQuery({industry,city,limit=10}){
 if(!Object.hasOwn(INDUSTRIES,industry)||!Object.hasOwn(CITIES,city))throw Object.assign(new Error('Choose a supported industry and city.'),{status:422});
 if(!Number.isInteger(limit)||limit<1||limit>20)throw Object.assign(new Error('Discovery limit must be 1–20.'),{status:422});
 const tag=INDUSTRIES[industry],c=CITIES[city];
 return `[out:json][timeout:25][maxsize:16777216];(nwr(around:5000,${c.lat},${c.lon})["${tag.key}"="${tag.value}"]["website"];nwr(around:5000,${c.lat},${c.lon})["${tag.key}"="${tag.value}"]["contact:website"];);out tags ${limit};`;
}
async function discoverBusinesses(input,{reader=requestPublic}={}){
 const query=discoveryQuery(input);const response=await reader('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:query}).toString(),timeout:35000,maxBytes:1500000,redirects:0});
 if(response.status!==200)throw new Error(`Discovery provider returned HTTP ${response.status}; no synthetic leads were added.`);
 let parsed;try{parsed=JSON.parse(response.text);}catch{throw new Error('Discovery provider returned invalid JSON.');}
 if(parsed.remark)throw new Error('Discovery provider reported an incomplete query. Retry later or import URLs.');
 if(!Array.isArray(parsed.elements))throw new Error('Discovery response is not a business list.');
 const companies=[];
 for(const item of parsed.elements.slice(0,20)){
  const t=item.tags||{};if(!t.name)continue;
  try{const url=normalizePublicUrl(t.website||t['contact:website']).href;if(companies.some(x=>new URL(x.website).hostname===new URL(url).hostname))continue;
   companies.push({name:clean(t.name).slice(0,180),website:url,country:CITIES[input.city].country,city:CITIES[input.city].label,industry:INDUSTRIES[input.industry].label,discoverySource:`https://www.openstreetmap.org/${['node','way','relation'].includes(item.type)?item.type:'node'}/${Number(item.id)}`,attribution:'© OpenStreetMap contributors (ODbL)',discoveredAt:new Date().toISOString()});
  }catch{/* Invalid public URL is not a lead. */}
 }
 return {companies:companies.slice(0,input.limit||10),attribution:'© OpenStreetMap contributors (ODbL)',note:'A bounded 5 km central-area sample, not all businesses in the city. Coverage varies; results are prospects, not verified buyers.'};
}
function buildDraft(company,service){
 if(company.status==='do-not-contact')throw Object.assign(new Error('This business is on the do-not-contact list.'),{status:409});
 if(!company.research?.checkedPages?.length)throw Object.assign(new Error('Research the website before generating a draft.'),{status:409});
 if(!service?.title||!service.shortDescription)throw Object.assign(new Error('Select a published CoffeeCODEHub service.'),{status:422});
 const observation=(company.research.observations||[]).find(x=>x.kind==='contact')||(company.research.observations||[])[0];
 if(!observation)throw Object.assign(new Error('There is not enough website evidence for a personalised draft.'),{status:409});
 const rawName=clean(company.name),name=rawName.length<=65&&rawName.split(/\s+/).length<=9&&!/[!?<>]/.test(rawName)?rawName:'your',fact=observation.kind==='contact'?'I found the inquiry/contact route on your website.':observation.kind==='booking'?'I noticed a booking link on your website.':observation.kind==='commerce'?'I noticed a shop link on your website.':'I visited your public website to learn a little about your business.';
 const questions={
 'web-development':'Which step from visiting your website to making an inquiry would you most like to improve?',
 'mobile-app-development':'Is there a recurring customer or staff task that would be easier in a dedicated mobile app?',
 'digital-marketing':'Which audience and business goal should your next social-media campaign focus on?',
 'ui-ux-design':'Which customer journey feels harder than it should: finding information, signing up, or completing an action?',
 'video-editing':'Are you planning short-form videos, product explainers, or edits of existing footage?',
 'seo-geo':'Which services and customer questions would you like people to discover more easily through search?'
 };
 const question=(company.research.opportunities||[]).find(o=>o.serviceSlug===service.slug)?.question||questions[service.slug]||'Which part of your digital customer experience is currently a priority?';
 const subject=name==='your'?'A question about your website':`A question for ${name}`;
 const body=`${name==='your'?'Hello,':`Hello ${name} team,`}\n\n${fact}\n\nAt CoffeeCODEHub, we offer ${service.title}. ${clean(service.shortDescription)}\n\n${question} If this is a current priority, we can discuss what would be useful for your business.\n\nKind regards,\nCoffeeCODEHub\nhttps://www.coffeecodehub.com/`;
 return {subject:subject.slice(0,180),body:body.slice(0,3500),serviceSlug:service.slug,evidenceIds:[observation.id],sourceUrls:[observation.sourceUrl],generationMode:'evidence-template',status:'draft',reviewRequired:true,sendingEnabled:false};
}
module.exports={decode,plain,parsePage,analyzePages,researchWebsite,discoveryQuery,discoverBusinesses,buildDraft,INDUSTRIES,CITIES};
