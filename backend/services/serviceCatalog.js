// Public presentation defaults only. Admin records and their IDs are never rewritten.
const catalog=require('../../knowledge/services.json');
const plain=value=>value?.toObject?value.toObject():value||{};
const key=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function definition(value={}){
 const x=typeof value==='string'?{slug:value}:plain(value);
 return catalog.find(s=>[s.slug,s.key,...s.aliases,key(s.title)].some(a=>a===key(x.slug)||a===key(x.title)||a===key(x.key)));
}
function enrich(value={},fallback){
 const x=plain(value),base=fallback||definition(x);if(!base)return x;
 const out={...base,...x,title:base.title,category:x.category||base.category,iconIdentifier:base.iconIdentifier};
 for(const name of ['shortDescription','fullDescription','timeline','timelineNote'])if(!String(out[name]||'').trim())out[name]=base[name];
 for(const name of ['keyFeatures','technologies','process','deliverables','faq'])if(!Array.isArray(out[name])||!out[name].length)out[name]=base[name];
 out.sections=Array.isArray(x.sections)?x.sections:[];
 return out;
}
function publicServices(rows=[]){
 const records=rows.map(plain);
 return catalog.flatMap(base=>{
  const record=records.find(x=>key(x.slug)===base.slug)||records.find(x=>definition(x)?.key===base.key);
  if(record?.isActive===false)return [];
  return [enrich(record||{},base)];
 });
}
module.exports={catalog,definition,enrich,publicServices};
