/** Actual CPU-trained v2 topic classifier. Never a source for company facts or access control. */
const artifact=require('../models-ai/coffeecodehub-dialogue-intent-v2.json');
const vocabulary=new Map(artifact.vocabulary.map((word,i)=>[word,i]));
function predictDialogueIntent(value){
 const text=String(value||'').toLowerCase().replace(/\s\s+/g,' ').slice(0,1800);
 if(!text.trim())return {intent:'general',confidence:0,margin:0,model:artifact.model};
 const counts=new Map();
 for(let n=artifact.ngram_min;n<=artifact.ngram_max;n++)for(let i=0;i+n<=text.length;i++){
  const idx=vocabulary.get(text.slice(i,i+n));if(idx!==undefined)counts.set(idx,(counts.get(idx)||0)+1);
 }
 const terms=[...counts].map(([i,n])=>[i,(1+Math.log(n))*artifact.idf[i]]);
 const norm=Math.sqrt(terms.reduce((s,[,v])=>s+v*v,0))||1;
 const scores=artifact.classes.map((_,c)=>artifact.intercept[c]+terms.reduce((s,[i,v])=>s+v/norm*artifact.weights[c][i],0));
 const max=Math.max(...scores),exps=scores.map(s=>Math.exp(s-max)),sum=exps.reduce((a,b)=>a+b,0);
 const ranks=exps.map((v,i)=>({intent:artifact.classes[i],confidence:v/sum})).sort((a,b)=>b.confidence-a.confidence);
 return {intent:ranks[0].intent,confidence:+ranks[0].confidence.toFixed(4),margin:+(ranks[0].confidence-ranks[1].confidence).toFixed(4),model:artifact.model};
}
module.exports={predictDialogueIntent};
