const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../knowledge');
const clean = s => String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const stop = new Set(('the a an in on at is are was were to for with from about this that and or of by you your we our can will have has how what why who ' +
 'i me my want ask know tell please do does could would give get more much also it its them they us company coffeecodehub coffee code hub ' +
 'kia kya kiya krna krte hai hay hain hy ha hn ki ka mein main man se sy ke kay k kaun ko mujhe mujhay muje aap ap h b aur batao btao chahiye chaiye' ).split(' '));
// Search aliases only, never facts. Roman Urdu / Urdu spelling variants are mapped to public topic words.
const aliases = [
 [/\b(websites?|web\s*site|websit|websitte|webst|web)\b|ویب\s*سائٹ|ویبسائٹ/giu, ' website '],
 [/\b(e[ -]?commerce|online\s*(?:store|shop)|ecommerce)\b|آن\s*لائن\s*(?:سٹور|اسٹور|دکان)/giu, ' ecommerce store '],
 [/\b(apps?|android|ios|mobile|flutter|react\s*native)\b|ایپ|موبائل/giu, ' mobile app '],
 [/\b(qeemat|keemat|kimat|paisa|paisay|budget|prices?|pricing|costs?|charges?|rates?|kitne|kitna)\b|قیمت|بجٹ|کتنے|کتنا|لاگت/giu, ' pricing cost '],
 [/\b(timeline|deadline|delivery|duration|waqt|kitnay\s*din|time)\b|وقت|مدت|دن/giu, ' timeline '],
 [/\b(process|procedure|steps?|tareeqa|tarika|tariqa|kaise|kesy|kese)\b|طریقہ|کیسے|مراحل/giu, ' process '],
 [/\b(services?|offer|provide|khidmat|sahulat)\b|سروسز|سروس|خدمات/giu, ' services '],
 [/\b(develop(?:ment|er|ers)?|build|banwani|banwana|banani|banao|bnani|bnana|banate|banaty)\b|بنانا|بنوانی|بنوانا|بناتے|ڈیویلپمنٹ/giu, ' development '],
 [/\b(ui.?ux|figma|wireframe|prototype|design(?:ing)?)\b|ڈیزائن/giu, ' design ux '],
 [/\b(seo|geo|ranking|rank|google|search\s*engine)\b|گوگل|رینکنگ/giu, ' seo search '],
 [/\b(marketing|social\s*media|instagram|facebook|ads|advertising)\b|مارکیٹنگ|سوشل\s*میڈیا/giu, ' marketing social '],
 [/\b(video|reels?|editing|animation)\b|ویڈیو|ایڈیٹنگ/giu, ' video editing '],
 [/\b(software|dashboard|automation|backend)\b|سافٹ\s*ویئر|ڈیش\s*بورڈ/giu, ' software '],
 [/\b(portfolio|projects?|previous\s*work)\b|پورٹ\s*فولیو|پروجیکٹ/giu, ' portfolio project '],
 [/\b(certificates?|quiz|internship|application|joining)\b|سرٹیفکیٹ|انٹرنشپ|درخواست/giu, ' certificate application '],
 [/\b(contact|email|whatsapp|address|phone)\b|رابطہ|ایمیل|ای\s*میل|واٹس\s*ایپ/giu, ' contact ']
];
function normalizeQuery(s) {
 let value = clean(s).normalize('NFKC').toLowerCase();
 for (const [pattern, replacement] of aliases) value = value.replace(pattern, replacement);
 return value;
}
function tokens(s) {
 return [...new Set(normalizeQuery(s).split(/[^\p{L}\p{N}]+/u).filter(x => x.length > 1 && !stop.has(x)))];
}
function extractDocuments(data, source) {
 const docs = [];
 const add = (title, body, kind = '', translations = {}) => {
  const value = clean(body);
  if (value) docs.push({title: clean(title).slice(0,130), text: value.slice(0,3000), source, kind, translations});
 };
 const extract = (value, label, depth = 0) => {
  if (depth > 6 || value == null) return;
  if (value && typeof value === 'object' && !Array.isArray(value) && (value.isPublished===false || value.isActive===false || value.status==='draft')) return;
  if (typeof value === 'string') { add(label, value, label); return; }
  if (Array.isArray(value)) {
   for (const item of value.slice(0,100)) {
    if(item && typeof item==='object' && (item.isPublished===false || item.isActive===false || item.status==='draft')) continue;
    if (typeof item === 'string') add(label,item,label);
    else if (item && typeof item === 'object') {
     if (item.question && item.answer) {add(item.question,item.answer,'faq',item.translations); continue;}
     if (item.title || item.name) {
      const mediaText = (item.sections || []).filter(x => x?.isPublished !== false).map(x => [x.title,x.description].filter(Boolean).join(': ')).join(' ');
      add(item.title || item.name,[item.description,item.shortDescription,item.fullDescription,item.content,item.answer,item.details,mediaText].filter(Boolean).join(' '),label,item.translations);
      continue;
     }
     extract(item,label,depth+1);
    }
   }
   return;
  }
  if (typeof value === 'object') {
   // Only explicitly supplied public CMS projections are passed to this function.
   for (const [key,item] of Object.entries(value)) {
    if (/^(updatedAt|private|secrets|password|passwordHash|token|apiKey|translations|note|consentAt|certificateSettings|_id|__v|isPublished|isActive|status)$/i.test(key)) continue;
    extract(item,key,depth+1);
   }
  }
 };
 extract(data, source);
 return docs;
}
let memo = {at:0,docs:[]};
function loadKnowledge() {
 if (Date.now()-memo.at < 10000 && memo.docs.length) return memo.docs;
 const paths = [path.join(root,'conversation-guide.json'),path.join(root,'website.json'),path.join(root,'generated','site.json')];
 let docs=[];
 for (const file of paths) {
  try {docs.push(...extractDocuments(JSON.parse(fs.readFileSync(file,'utf8')),path.relative(root,file)));}
  catch(e) {if(e.code !== 'ENOENT') console.warn('[knowledge] Invalid knowledge file:',path.basename(file));}
 }
 memo={at:Date.now(),docs:docs.slice(0,300)};
 return memo.docs;
}
function retrieve(query, docs=loadKnowledge(), limit=4) {
 const q=tokens(query);
 if (!q.length) return [];
 const unique = new Map();
 for (const doc of docs) {
  const key=doc.kind==='services'?normalizeQuery(doc.title).replace(/\b(websites|web)\b/g,'website').replace(/[^\p{L}\p{N} ]/gu,'').trim():clean(doc.title).toLowerCase();
  // Later CMS facts override a bundled document with the same title.
  if (doc.text) unique.set(key,doc);
 }
 const entries=[...unique.values()];
 const prepared=entries.map(doc=>({doc,titleTokens:new Set(tokens(doc.title)),bodyTokens:new Set(tokens(doc.text))}));
 const frequencies=new Map();
 for(const row of prepared)for(const t of new Set([...row.titleTokens,...row.bodyTokens]))frequencies.set(t,(frequencies.get(t)||0)+1);
 const exactKey=s=>clean(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
 const ranked=prepared.map(({doc,titleTokens,bodyTokens})=>{
  let score=exactKey(doc.title)===exactKey(query)?1000:0,hits=0;
  for (const t of q) {
   const title=titleTokens.has(t),body=bodyTokens.has(t);
   if (title || body) {
    const frequency=frequencies.get(t)||0;
    const idf=1+Math.log(1+entries.length/(1+frequency));
    score+=(title?4:1)*idf; hits++;
   }
  }
  // Broad boilerplate must not outrank a concrete service or an exact FAQ.
  if (doc.kind==='services') score*=1.12;
  if (/^(primaryService|organization|contact)$/i.test(doc.title)) score*=0.55;
  if (/Published/.test(doc.source||'')) score*=1.10;
  return {...doc,score,hits};
 }).filter(d=>d.score>0).sort((a,b)=>b.score-a.score);
 return ranked.slice(0,Math.max(1,Math.min(limit,8))).map(d=>({...d,text:d.text.slice(0,1400)}));
}
function clearKnowledgeCache(){memo={at:0,docs:[]};}
module.exports={tokens,normalizeQuery,loadKnowledge,retrieve,extractDocuments,clearKnowledgeCache,root};
