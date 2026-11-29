const services=require('../../knowledge/services.json');
const normalize=x=>String(x||'').normalize('NFKC').toLowerCase();
function keyFor(text){
 const q=normalize(text);
 if(/video|reels?|editing|ویڈیو/.test(q))return 'video';
 if(/\bseo\b|\bgeo\b|search.engine|ranking|گوگل/.test(q))return 'seo';
 if(/social|instagram|facebook|linkedin|marketing|سوشل|مارکیٹنگ/.test(q))return 'social';
 if(/ui.?ux|ux.?ui|figma|wireframes?|prototype|user.experience/.test(q))return 'design';
 if(/website.{0,18}(?:not|rather than).{0,8}app|website.*(?:on mobile|mobile browser)|wordpress|woocommerce|\bmern\b|next\.?js|web(?:site)?|e.?commerce|ویب/.test(q))return 'website';
 if(/mobile|android|ios|flutter|react.native|\bapps?\b|ایپ/.test(q))return 'app';
 return null;
}
function topic(question,history=[]){
 const current=keyFor(question);if(current)return current;
 for(const m of [...history].reverse()){if(['visitor','user'].includes(m.role)){const k=keyFor(m.text||m.content);if(k)return k;}}
 return null;
}
function documents(){return services.flatMap(s=>[
 {title:s.title,kind:'services',source:'Service planning guide (scope and timing require confirmation)',text:`${s.fullDescription} Includes: ${s.keyFeatures.join('; ')}. Tools: ${s.technologies.join(', ')}. Planning timeline: ${s.timeline} ${s.timelineNote}`},
 ...s.faq.map(f=>({title:`${s.title}: ${f.question}`,kind:'faq',source:'Service planning guide (scope and timing require confirmation)',text:f.answer})),
 {title:`${s.title}: Process and deliverables`,kind:'services',source:'Service planning guide (scope and timing require confirmation)',text:s.process.map(x=>`${x.title}: ${x.description}`).join('\n')+'\nDeliverables: '+s.deliverables.join('; ')}
]);}
function brief(){return services.map(s=>`${s.title}: ${s.shortDescription} Tools/options: ${s.technologies.join(', ')}. Typical planning: ${s.timeline} Includes: ${s.keyFeatures.slice(0,3).join('; ')}.`).join('\n');}
function keepInChat(text){
 return String(text||'').replace(/\[([^\]]*)\]\(https?:\/\/(?:wa\.me|(?:api\.|web\.)?whatsapp\.com)[^)]*\)/gi,'continue in this chat')
 .replace(/https?:\/\/(?:wa\.me|(?:api\.|web\.)?whatsapp\.com)\S*/gi,'this chat')
 .replace(/(?:continue|connect|contact|follow up|reach (?:us|the team)|ask (?:us|the team)|speak (?:to|with) (?:us|the team))\s+(?:on|via|through|using)\s+WhatsApp/gi,'continue in this chat')
 .replace(/(?:our |the )?WhatsApp(?: number)?(?:\s*\+?\d[\d\s-]{6,})?/gi,'this chat');
}
function fallback(question,history=[],matches=[]){
 const q=normalize(question),key=topic(question,history),s=services.find(s=>s.key===key);
 if(/\b(services|what do you do|what.*offer)\b/.test(q)&&!keyFor(question))return `We offer ${services.map(s=>s.title).join(', ')}. What do you need help with?`;
 if(/^(hi|hello|hey|salam|aoa)[!.,\s]*$/.test(q))return 'Hi! What would you like to know about our services?';
 if(/^(thanks|thank you|shukriya)[!.,\s]*$/.test(q))return 'You’re welcome. You can ask your next question here.';
 if(s?.key==='website'&&(/compare|versus|\bvs\b|better|best|difference/.test(q)||/choose|which/.test(q)&&/wordpress|react|next\.?js/.test(q))){
  const all=normalize(history.map(m=>m.text||m.content||'').join(' ')+' '+q);
  const recommendation=/custom|dashboard|portal|web app|booking system|roles/.test(all)?'For the custom workflows you mentioned, I would start with Next.js.':/e.?commerce|store|checkout/.test(all)?'For a standard store managed by a small team, start by comparing WooCommerce with a custom Next.js build; choose custom when standard store tools cannot support your workflows.':'For a blog or a straightforward business site that you want to edit yourself, I would start with WordPress. For a custom application or advanced integrations, I would choose Next.js.';
  return `WordPress is good for blogs and content-led business sites: editing is easy, but plugins need updates. React is good for interactive app screens: it is flexible, but routing and search-friendly rendering need extra choices. Next.js adds routing and server rendering to React: it suits custom public sites and apps, but needs developer-led maintenance. ${recommendation} ${/blog|business site|store|dashboard|portal|restaurant/.test(all)?'':'Is this mainly a content website, an online store or a custom web app?'}`.trim();
 }
 if(s&&/timeline|how long|how soon|duration|weeks?|kitn.*din|waqt/.test(q))return `${s.timeline} These are planning examples, not promised delivery dates. Final timing depends on the agreed features, available assets and feedback.`;
 if(s&&/cost|price|budget|quote|charges|qeemat|keemat|kitna/.test(q)){
  const f=s.faq.find(f=>/price|cost|drives/.test(f.question.toLowerCase()));
  return `${f?.answer||'There is no confirmed fixed price in our website information. Scope, complexity, assets, integrations and review rounds affect the quote.'} What are the main features or deliverables you need?`;
 }
 if(/revision|revision policy|review rounds/.test(q))return 'Revision rounds and feedback deadlines are agreed in the proposal. We do not promise unlimited revisions. New requirements outside the approved scope may change the price and schedule.';
 if(/maintenance|after launch|hosting/.test(q))return 'Maintenance, hosting, third-party subscriptions, backups and future changes are agreed separately. The proposal should state any included bug-fix period and ongoing support. What support will you need after launch?';
 if(s&&/process|steps|how.*work|approach/.test(q))return s.process.map((p,i)=>`${i+1}. ${p.title}: ${p.description}`).join('\n');
 if(s&&/deliverable|included|include|receive|what.*get/.test(q))return `${s.title} can include ${s.keyFeatures.join('; ')}. Handover: ${s.deliverables.join('; ')}. The final proposal confirms what is included.`;
 if(s&&/tools|technolog|tech stack|platform/.test(q))return `${s.title} options include ${s.technologies.join(', ')}. The choice depends on your use case, existing systems and who will maintain the work.`;
 if(s){
  const terms=q.match(/[\p{L}\p{N}]+/gu)||[];
  const ranked=s.faq.map(f=>({f,n:terms.filter(t=>t.length>3&&normalize(f.question).includes(t)).length})).sort((a,b)=>b.n-a.n);
  if(ranked[0]?.n>=2)return ranked[0].f.answer;
  const specific=matches.find(m=>m.kind==='faq'&&(!keyFor(m.title)||keyFor(m.title)===key));
  if(specific&&/\?/.test(question))return keepInChat(specific.text);
  return `${s.fullDescription} What is the main result you want from this project?`;
 }
 const item=matches.find(m=>m.kind==='faq')||matches[0];
 return item?keepInChat(item.text):'I do not have a confirmed answer for that detail. Tell me which service you mean, or ask for a team member in this chat.';
}
module.exports={services,keyFor,topic,documents,brief,keepInChat,fallback};
