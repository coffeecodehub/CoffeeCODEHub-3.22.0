'use strict';
// A small fitted TF-IDF retrieval model, not a newly trained generative LLM.
const crypto=require('node:crypto');
const stop=new Set('a an the is are was were and or of for to in on with do does can could would please about what how which tell me you your our we i it this that have has'.split(' '));
const aliases={qeemat:'price',keemat:'price',قیمت:'price',khidmat:'services',خدمات:'services',website:'web',websites:'web',ecommerce:'commerce',shop:'commerce',online:'online',app:'application',apps:'application',mobile:'application',seo:'search',optimization:'search',branding:'brand',logo:'brand',animation:'motion',animations:'motion',video:'motion',videos:'motion',marketing:'marketing',digital:'digital',designs:'design',development:'develop',developing:'develop',booking:'booking',banwana:'develop',banana:'develop'};
function words(s){return String(s||'').normalize('NFKC').toLowerCase().replace(/e[- ]commerce/g,'ecommerce').match(/[\p{L}\p{N}]{2,}/gu)?.filter(x=>!stop.has(x)).map(x=>Object.hasOwn(aliases,x)?aliases[x]:x)||[];}
function fingerprint(docs){return crypto.createHash('sha256').update(JSON.stringify(docs.map(({id,title,text})=>({id,title,text})))).digest('hex');}
function normalise(vector){const norm=Math.sqrt(Object.values(vector).reduce((a,b)=>a+b*b,0))||1;for(const k of Object.keys(vector))vector[k]/=norm;return vector;}
function fit(documents){
 const freq=Object.create(null),terms=documents.map(d=>{const counts=Object.create(null);for(const w of [...words(d.title),...words(d.title),...words(d.text)])counts[w]=(counts[w]||0)+1;for(const w of Object.keys(counts))freq[w]=(freq[w]||0)+1;return counts;});
 const idf=Object.create(null);for(const [w,n] of Object.entries(freq))idf[w]=Math.log((documents.length+1)/(n+1))+1;
 const vectors=terms.map((terms,i)=>{const v=Object.create(null);for(const [w,n] of Object.entries(terms))v[w]=(1+Math.log(n))*idf[w];return {id:documents[i].id,weights:normalise(v)};});
 return {format:'cch-tfidf-v1',algorithm:'TF-IDF cosine retrieval',fingerprint:fingerprint(documents),idf,vectors,documentCount:documents.length,vocabularySize:Object.keys(idf).length,trainedAt:new Date().toISOString(),generativeWeightsTrained:false};
}
function rank(query,model,documents,limit=8){if(model.format!=='cch-tfidf-v1'||model.fingerprint!==fingerprint(documents))return [];const v=Object.create(null);for(const w of words(query))if(Object.hasOwn(model.idf,w))v[w]=(v[w]||0)+1;for(const w of Object.keys(v))v[w]=(1+Math.log(v[w]))*model.idf[w];normalise(v);const byId=new Map(documents.map(d=>[d.id,d]));return model.vectors.map(d=>({...byId.get(d.id),learnedScore:Object.entries(v).reduce((sum,[w,n])=>sum+n*(Object.hasOwn(d.weights,w)?d.weights[w]:0),0)})).filter(d=>d.id&&d.learnedScore>0.08).sort((a,b)=>b.learnedScore-a.learnedScore).slice(0,limit);}
function evaluate(model,documents){
 // This is an in-corpus retrieval self-check, NOT held-out human answer quality or an accuracy guarantee.
 const queries=documents.slice(0,500).map(d=>({question:d.title,sourceId:d.id}));let hits=0;for(const q of queries)if(rank(q.question,model,documents,5).some(d=>d.id===q.sourceId))hits++;
 return {kind:'in-corpus-title-retrieval-self-check',examples:queries.length,top5Hits:hits,top5Rate:queries.length?Number((hits/queries.length).toFixed(4)):0,independentEvaluation:false,note:'Titles from the fitting corpus are queries; duplicate titles may match other chunks. This is a wiring check, not general answer accuracy.'};
}
let cached;
function learnedRanking(question,documents){const hash=fingerprint(documents);if(!cached||cached.fingerprint!==hash)cached=fit(documents);return rank(question,cached,documents);}
async function trainCurrent(admin){const index=await require('./websiteSources').loadWebsiteSources({refresh:true});if(index.warnings.some(w=>/unavailable:|could not be fully loaded/i.test(w)))throw Object.assign(new Error('Website content is temporarily unavailable. Retry training after all published collections load.'),{status:503});
 const model=fit(index.documents),metrics=evaluate(model,index.documents);cached=model;const Training=require('../models/SalesAutomation').Training;await Training.findOneAndUpdate({key:'website'},{$set:{fingerprint:model.fingerprint,model,metrics,trainedAt:new Date(),approvedBy:admin}},{upsert:true,returnDocument:'after'});return {algorithm:model.algorithm,documentCount:model.documentCount,vocabularySize:model.vocabularySize,fingerprint:model.fingerprint,trainedAt:model.trainedAt,metrics,warnings:index.warnings,generativeWeightsTrained:false};}
module.exports={words,fingerprint,fit,rank,evaluate,learnedRanking,trainCurrent};
