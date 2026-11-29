/** Full session history for one queued visitor turn. Never trim old messages.
 * Link delayed AI replies to their visitor turn, and exclude not-yet-asked future turns.
 */
function order(a,b){return (+new Date(a.createdAt)-+new Date(b.createdAt))||String(a._id||'').localeCompare(String(b._id||''));}
function historyForTurn(rows,job){
 const chronological=[...rows].sort(order);
 const visitors=chronological.filter(m=>m.role==='visitor'&&order(m,job)<=0);
 const allowed=new Set(visitors.map(m=>String(m._id)));
 const emitted=new Set(),result=[];
 const push=m=>{const id=String(m._id||'');if(!id||!emitted.has(id)){result.push(m);if(id)emitted.add(id);}};
 for(const m of chronological){
  if(m.role==='ai'&&m.replyFor)continue; // Insert delayed replies directly after their parent turn.
  if(order(m,job)>0)continue;
  push(m);
  if(m.role==='visitor'&&String(m._id)!==String(job._id)){
   for(const answer of chronological.filter(x=>x.role==='ai'&&String(x.replyFor||'')===String(m._id)))push(answer);
  }
 }
 return result.filter(m=>m.role!=='visitor'||allowed.has(String(m._id)));
}
/** All prior visible messages, including human replies, saved fallbacks and support notices.
 * Stored system notices are conversation data, never privileged system instructions.
 */
function modelMessages(question,history=[]){
 const rows=history.map(m=>({role:m.role||m.sender,content:String(m.text??m.content??'')})).filter(m=>m.content.trim());
 const last=rows.at(-1);
 if(last&&['visitor','user'].includes(last.role)&&last.content.trim()===String(question).trim())rows.pop();
 const safe=require('./supportDialogue').privacySafeText;
 const messages=rows.map(m=>({role:['visitor','user'].includes(m.role)?'user':'assistant',content:safe(m.role==='system'?`[Support notice] ${m.content}`:m.role==='human'?`[Human agent] ${m.content}`:m.content)}));
 messages.push({role:'user',content:safe(question)});
 return messages;
}
module.exports={historyForTurn,modelMessages};
