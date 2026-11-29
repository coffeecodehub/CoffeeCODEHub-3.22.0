// Test-only in-memory Mongo-shaped store. Tests exercise real Express routes/worker logic,
// not a substitute for staging against MongoDB. No network/database credentials are used.
const crypto=require('node:crypto');
const clone=value=>structuredClone(value);
const id=()=>crypto.randomBytes(12).toString('hex');
function eq(a,b){if(a==null&&b==null)return true;if(a instanceof Date||b instanceof Date)return +new Date(a)===+new Date(b);return String(a)===String(b);}
function value(doc,key){return key.split('.').reduce((v,k)=>v?.[k],doc);}
function match(doc,query={}){
 for(const [key,v] of Object.entries(query)){
  if(key==='$or'){if(!v.some(q=>match(doc,q)))return false;continue;}
  if(key==='$and'){if(!v.every(q=>match(doc,q)))return false;continue;}
  const actual=value(doc,key);
  if(v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Date)){
   for(const [op,expect] of Object.entries(v)){
    if(op==='$exists'&&((actual!==undefined)!==expect))return false;
    if(op==='$in'&&!expect.some(x=>eq(actual,x)))return false;
    if(op==='$ne'&&eq(actual,expect))return false;
    if(op==='$lt'&&!(actual<expect))return false;
    if(op==='$lte'&&!(actual<=expect))return false;
    if(op==='$gt'&&!(actual>expect))return false;
    if(op==='$gte'&&!(actual>=expect))return false;
    if(op==='$regex'&&!new RegExp(expect,v.$options||'').test(actual||''))return false;
   }
  }else if(!eq(actual,v))return false;
 }
 return true;
}
function apply(doc,changes,insert=false){
 if(Object.keys(changes).every(x=>!x.startsWith('$')))Object.assign(doc,clone(changes));
 if(changes.$set)Object.assign(doc,clone(changes.$set));
 if(insert&&changes.$setOnInsert)Object.assign(doc,clone(changes.$setOnInsert));
 for(const [k,v] of Object.entries(changes.$inc||{}))doc[k]=(doc[k]||0)+v;
 for(const k of Object.keys(changes.$unset||{}))delete doc[k];
 doc.updatedAt=new Date();return doc;
}
function model(defaults={},unique=[]){
 const rows=[];
 const hydrate=d=>d?Object.assign(clone(d),{async save(){const clean={...this};delete clean.save;delete clean.toObject;rows[rows.findIndex(x=>eq(x._id,this._id))]=clone(clean);return this;},toObject(){const clean={...this};delete clean.save;delete clean.toObject;return clone(clean);}}):null;
 class Query{
  constructor(fn){this.fn=fn;this.sortBy=null;this.cap=Infinity;this.plain=false;}
  sort(s){this.sortBy=s;return this;}limit(n){this.cap=n;return this;}select(){return this;}maxTimeMS(){return this;}lean(){this.plain=true;return this;}
  async exec(){let x=await this.fn();if(Array.isArray(x)){if(this.sortBy)x.sort((a,b)=>{for(const [k,dir] of Object.entries(this.sortBy)){if(a[k]<b[k])return -dir;if(a[k]>b[k])return dir;}return 0;});x=x.slice(0,this.cap);return this.plain?clone(x):x.map(hydrate);}return this.plain?clone(x):hydrate(x);}
  then(resolve,reject){return this.exec().then(resolve,reject);}
 }
 const api={rows,
  async create(data){for(const k of unique)if(data[k]!==undefined&&rows.some(x=>eq(x[k],data[k])))throw Object.assign(new Error('Duplicate'),{code:11000});const row={_id:id(),createdAt:new Date(),updatedAt:new Date(),...clone(defaults),...clone(data)};rows.push(row);return hydrate(row);},
  find:q=>new Query(()=>rows.filter(x=>match(x,q))),findOne:q=>new Query(()=>rows.find(x=>match(x,q))||null),findById:i=>new Query(()=>rows.find(x=>eq(x._id,i))||null),
  findOneAndUpdate(q,u,opts={}){return new Query(()=>{let candidates=rows.filter(x=>match(x,q));if(opts.sort)candidates.sort((a,b)=>{for(const[k,d]of Object.entries(opts.sort)){if(a[k]<b[k])return -d;if(a[k]>b[k])return d;}return 0;});let row=candidates[0];if(!row&&opts.upsert){row={_id:id(),createdAt:new Date(),...clone(defaults),...Object.fromEntries(Object.entries(q).filter(([k,v])=>!k.startsWith('$')&&(typeof v!=='object'||v===null)))};apply(row,u,true);rows.push(row);}else if(row)apply(row,u);return row||null;});},
  async updateOne(q,u){const row=rows.find(x=>match(x,q));if(row)apply(row,u);return {matchedCount:row?1:0,modifiedCount:row?1:0};},
  async updateMany(q,u){const matches=rows.filter(x=>match(x,q));for(const row of matches)apply(row,u);return {matchedCount:matches.length,modifiedCount:matches.length};},
  async deleteOne(q){const idx=rows.findIndex(x=>match(x,q));if(idx>=0)rows.splice(idx,1);},
  async countDocuments(q){return rows.filter(x=>match(x,q)).length;},
  findByIdAndUpdate(i,u,o){return this.findOneAndUpdate({_id:i},u,o);}
 };
 return api;
}
module.exports={model,match,id};
