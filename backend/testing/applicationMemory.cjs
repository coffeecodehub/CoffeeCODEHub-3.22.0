'use strict';
// Isolated verification only. No production route imports this memory adapter.
const crypto=require('node:crypto'),clone=x=>x==null?x:structuredClone(x),get=(r,k)=>k.split('.').reduce((v,n)=>v?.[n],r);
function set(r,k,v){const p=k.split('.'),last=p.pop();let o=r;for(const key of p)o=o[key]||(o[key]={});o[last]=clone(v);}
function unset(r,k){const p=k.split('.'),last=p.pop();let o=r;for(const key of p)o=o?.[key];if(o)delete o[last];}
const eq=(a,b)=>a==null&&b==null||String(a)===String(b);
function match(r,q={}){return Object.entries(q).every(([k,v])=>{if(k==='$or')return v.some(x=>match(r,x));const a=get(r,k);if(v&&typeof v==='object'&&!(v instanceof Date))return Object.entries(v).every(([op,b])=>{switch(op){case '$ne':return !eq(a,b);case '$in':return b.some(x=>eq(a,x));case '$nin':return !b.some(x=>eq(a,x));case '$lt':return a!=null&&a<b;case '$exists':return (a!==undefined)===b;default:throw new Error('Unsupported fixture operator: '+op);}});return eq(a,v);});}
function model(){const rows=[];function hydrate(r){if(!r)return null;const d=clone(r);Object.defineProperty(d,'toObject',{value:()=>clone(Object.fromEntries(Object.entries(d)))});Object.defineProperty(d,'save',{value:async()=>{Object.assign(r,clone(Object.fromEntries(Object.entries(d))));return d;}});return d;}
 class Query{constructor(fn){this.fn=fn;this.plain=false;}select(){return this;}sort(){return this;}lean(){this.plain=true;return this;}then(a,b){return Promise.resolve().then(this.fn).then(r=>Array.isArray(r)?r.map(hydrate):hydrate(r)).then(a,b);}}
 function update(r,u){for(const[k,v]of Object.entries(u.$set||{}))set(r,k,v);for(const k of Object.keys(u.$unset||{}))unset(r,k);for(const[k,v]of Object.entries(u.$inc||{}))set(r,k,(get(r,k)||0)+v);}
 return {rows,create:async input=>{const r={_id:crypto.randomBytes(12).toString('hex'),createdAt:new Date(),certificate:{issued:false,revokedAt:null,requestStatus:'not-requested',emailStatus:'not-sent'},...clone(input)};rows.push(r);return hydrate(r);},find:q=>new Query(()=>rows.filter(r=>match(r,q))),findById:id=>new Query(()=>rows.find(r=>eq(r._id,id))),findOneAndUpdate:(q,u)=>new Query(()=>{const r=rows.find(r=>match(r,q));if(r)update(r,u);return r;}),findByIdAndUpdate:(id,u)=>new Query(()=>{const r=rows.find(r=>eq(r._id,id));if(r)update(r,u);return r;}),updateOne:async(q,u)=>{const r=rows.find(r=>match(r,q));if(r)update(r,u);return {matchedCount:r?1:0};}};
}
module.exports={model};
