// CoffeeCODEHub-owned CPU-trained intent classifier. No API key, no private chat training.
// Accuracy metrics & dataset: training/intent-evaluation.json.
const artifact=require('../models-ai/coffeecodehub-intent-v1.json');
const lookup=new Map(artifact.vocabulary.map((word,index)=>[word,index]));
function predictIntent(value){
 const text=String(value||'').toLowerCase().slice(0,600);
 if(!text.trim())return {intent:'general',confidence:0,model:'coffeecodehub-intent-v1'};
 const counts=new Map();
 for(let n=artifact.ngram_min;n<=artifact.ngram_max;n++)for(let i=0;i+n<=text.length;i++){
  const idx=lookup.get(text.slice(i,i+n));
  if(idx!==undefined)counts.set(idx,(counts.get(idx)||0)+1);
 }
 let squared=0;const terms=[];
 for(const [idx,count] of counts){const tf=(artifact.sublinear_tf?1+Math.log(count):count)*artifact.idf[idx];terms.push([idx,tf]);squared+=tf*tf;}
 const norm=Math.sqrt(squared)||1;
 const raw=artifact.classes.map((_,index)=>artifact.intercept[index]);
 for(const [idx,tf] of terms){const v=tf/norm;for(let c=0;c<raw.length;c++)raw[c]+=v*artifact.weights[c][idx];}
 const mx=Math.max(...raw);const probs=raw.map(v=>Math.exp(v-mx));const sum=probs.reduce((a,b)=>a+b,0);
 const best=probs.indexOf(Math.max(...probs));
 return {intent:artifact.classes[best],confidence:Number((probs[best]/sum).toFixed(3)),model:'coffeecodehub-intent-v1'};
}
module.exports={predictIntent};
