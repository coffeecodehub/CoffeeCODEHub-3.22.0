/** Conversation planning is deterministic and never grants access or sends notifications.
 * Website facts remain in the knowledge files/CMS; this module tracks topic and question type.
 */
const {normalizeQuery,tokens}=require('./supportKnowledge');
const questionKey=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
const clean=s=>String(s||'').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').trim();
const choose=(lang,en,roman,urdu)=>lang==='urdu'?urdu:lang==='roman'?roman:en;
const topicRules=[
 ['ecommerce',/\b(e[ -]?commerce|online\s*(?:shop|store)|checkout|shopping\s*cart)\b|آن\s*لائن\s*(?:دکان|اسٹور|سٹور)/i],
 ['wordpress',/\b(wordpress|word\s*press|elementor|woocommerce)\b|ورڈ\s*پریس/i],
 ['mobile',/\b(mobile|android|ios|iphone|flutter|react\s*native|app(?:s|\s+development)?)\b|موبائل|ایپ(?:\s|$|س)/i],
 ['uiux',/\b(ui[ /-]?ux|ux|ui|figma|wireframes?|prototyp(?:e|ing))\b|یوزر\s*انٹرفیس|وائر\s*فریم/i],
 ['seo',/\b(seo|geo|google|ranking|rank|search\s*engine|generative\s*engine)\b|گوگل|رینک/i],
 ['marketing',/\b(marketing|social\s*media|instagram|facebook|ads|advertising)\b|مارکیٹنگ|سوشل\s*میڈیا/i],
 ['video',/\b(video|reel|reels|editing|motion\s*graphics)\b|ویڈیو|ایڈیٹنگ/i],
 ['branding',/\b(branding|brand\s*(?:identity|strategy)|logo)\b|برانڈ|لوگو/i],
 ['software',/\b(software|dashboard|automation|crm|api|internal\s*tool|business\s*portal)\b|سافٹ\s*ویئر|ڈیش\s*بورڈ/i],
 ['certificate',/\b(certificate|quiz|internship|applicant|application\s*(?:portal|status)|join\s*(?:your|our|the)?\s*team)\b|سرٹیفکیٹ|انٹرنشپ|درخواست/i],
 ['website',/\b(web\s*site|website|websites|websit|websitte|webst|web\s*(?:development|design|app)|next\.?js|mern)\b|ویب\s*سائٹ|ویبسائٹ/i]
];
function explicitTopics(value){
 let s=clean(value).replace(/\bweb apps?\b/gi,'website application');
 // Remove only explicitly rejected service nouns, not problems like "not working".
 s=s.replace(/\b(?:not|no|without|don.t (?:want|need)|do not (?:want|need))\s+(?:(?:a|an|any|the)\s+)?(?:mobile apps?|apps?|websites?|web design|wordpress|seo|software)\b/gi,' ');
 const parts=s.split(/\b(?:but|instead|rather|actually|balke)\b/i);
 const last=parts.at(-1);
 if(parts.length>1&&topicRules.some(([,re])=>re.test(last)))s=last;
 const found=topicRules.filter(([,re])=>re.test(s)).map(([t])=>t);
 if(found.includes('website')&&found.includes('mobile')&&!/\b(?:mobile|android|ios|iphone)\s+apps?\b/i.test(s))return ['website',...found.filter(t=>t!=='website'&&t!=='mobile')];
 return found;
}
function topicForDocument(doc={}){return explicitTopics(doc.title||'')[0]||'';}
function explicitLanguage(text){
 const s=clean(text);
 if(/(?:roman\s*(?:urdu|english)|رومن\s*اردو)/i.test(s))return 'roman';
 if(/(?:\b(?:in|speak|reply|answer|use)\s+(?:only\s+)?english\b|english\s*(?:please|mein|me|main)|انگریزی\s*میں)/i.test(s))return 'en';
 if(/(?:\b(?:in|speak|reply|answer|use)\s+(?:only\s+)?urdu\b|urdu\s*(?:please|mein|me|main)|اردو\s*میں)/i.test(s))return 'urdu';
 return '';
}
const romanPattern=/\b(kya|kia|kiya|mujhya|mujhe|mujhay|muje|mujhy|bnani|bnwana|bnwani|banani|faiday|faide|faida|batai|ha|aap|apka|chahiye|chaiye|chahye|kesy|kaise|kese|karna|krna|hai|hay|hain|hn|batao|btao|milega|banwana|banwani|qeemat|keemat|aur|acha|salam|assalam|aoa|nayi|purani|han|haan|ji|kitne|kitna|kitnay|din|lagain|lagay|lgy|ge)\b/i;
function languageFor(question,history=[]){
 const forced=explicitLanguage(question);if(forced)return forced;

 if(/[\u0600-\u06ff]/.test(question))return 'urdu';
 if(romanPattern.test(question))return 'roman';
 if(tokens(question).length<=3){
  for(const m of [...history].reverse()){
   if(m.role!=='visitor'||clean(m.text)===clean(question))continue;
   const historicalLanguage=explicitLanguage(m.text);if(historicalLanguage)return historicalLanguage;
   if(/[\u0600-\u06ff]/.test(m.text))return 'urdu';
   if(romanPattern.test(m.text))return 'roman';
   if(tokens(m.text).length>3)return 'en';
  }
 }
 return 'en';
}
function facetFor(question){
 const s=clean(question).toLowerCase();
 if(/\b(?:founder|co-?founder|ceo|owner|who owns|who founded|founded in|established in)\b/.test(s))return 'company';
 if(/how (?:long|soon)|deadline|duration|timeline|kitn[aeiy]*\s*(?:din|waqt|time)|kab\s*(?:tak|ready|complete)|کتن[اےی]\s*(?:وقت|دن)|کب تک/.test(s))return 'timeline';
 if(/refund|discount|return\s*(?:my|the)?\s*money|رقم.*واپس|رعایت/.test(s))return 'policy';
 if(/guarantee|guaranteed|promise|first (?:place|rank)|number\s*1|top\s*(?:rank|position)|گارنٹی|ضمانت/.test(s))return 'guarantee';
 if(/how much|price|pricing|cost|budget|charges|quote|quotation|qeemat|keemat|kimat|\brate\b|کتن[اےی].*(?:پیس|قیمت)|قیمت|بجٹ/.test(s))return 'pricing';
 if(/email|e-mail|whatsapp|contact|phone number|address|location|office|rabta|رابطہ|نمبر|پتہ/.test(s))return 'contact';
 if(/portfolio|show.{0,25}(?:work|projects)|examples?\s*(?:of)?\s*(?:your)?\s*work|previous work|projects|case stud|پورٹفولیو|پچھلا کام/.test(s))return 'portfolio';
 if(/privacy|private|password|secure|security|credentials|secret|نجی|پاس ورڈ|سیکیورٹی/.test(s))return 'privacy';
 if(/(?:not|isn.t|aren.t|doesn.t|won.t|cannot|can.t)\s+(?:work(?:ing)?|play(?:ing)?|load(?:ing)?|open)|broken|crash|error|timeout|nahi.*(?:chal|work)|nae.*(?:chal|work)|خراب|نہیں.*چل/.test(s))return 'troubleshooting';
 if(/process|procedure|steps|start|shuru|tareeqa|tariqa|طریقہ|شروع/.test(s))return 'process';
 if(/(?:can i|how (?:can|do) i|khud|خود).*(?:edit|update|change)|cms|admin panel/.test(s))return 'editing';
 if(/slow|loading|speed|performance|آہستہ|سست/.test(s))return 'performance';
 if(/maintain|maintenance|after launch|support hours|backup/.test(s))return 'maintenance';
 if(/hosting|domain|renewal/.test(s))return 'hosting';
 if(/payment|checkout|gateway|ادائیگی/.test(s))return 'payments';
 if(/responsive|mobile friendly|phone screen|work on.*(?:mobile|phone)|موبائل.*ویب/.test(s))return 'responsive';
 if(/difference|compare|versus|\bvs\b|better|farq|frq|فرق/.test(s))return 'compare';
 if(/what is|what does .* mean|explain|samjhao|کیا ہے|سمجھ/.test(s))return 'explain';
 return 'overview';
}
const topicLabel={en:{website:'website',ecommerce:'online store',wordpress:'WordPress site',mobile:'mobile app',uiux:'UI/UX design',seo:'SEO/GEO',marketing:'marketing',video:'video editing',branding:'branding',software:'software',certificate:'application'},roman:{website:'website',ecommerce:'online store',wordpress:'WordPress site',mobile:'app',uiux:'UI/UX design',seo:'SEO/GEO',marketing:'marketing',video:'video editing',branding:'branding',software:'software',certificate:'application'},urdu:{website:'ویب سائٹ',ecommerce:'آن لائن اسٹور',wordpress:'WordPress سائٹ',mobile:'موبائل ایپ',uiux:'UI/UX ڈیزائن',seo:'SEO/GEO',marketing:'مارکیٹنگ',video:'ویڈیو ایڈیٹنگ',branding:'برانڈنگ',software:'سافٹ ویئر',certificate:'درخواست'}};
function planConversation(question,history=[]){
 const visitor=history.filter(m=>m.role==='visitor'&&clean(m.text)!==clean(question)).slice(-10);
 const topics=explicitTopics(question);let topic=topics[0]||'',inherited=false;
 const facet=facetFor(question),language=languageFor(question,history);
 // Context inheritance is limited to project/website follow-ups, not every unrelated question.
 const followup=/^(?:and |also |aur |or |what about |us|is|yeh|woh|ye |wo |han|haan|ji|yes|no|new|existing|nayi|purani|one |two |three |\d)|^(?:price|budget|cost|timeline|how long|how much|how soon|why|explain more)|^(?:اور|جی|ہاں|نہیں|نئی|پرانی|کتن)/i.test(question)||tokens(question).length<=5;
 if(!topic&&followup){for(const m of [...visitor].reverse()){const prev=explicitTopics(m.text);if(prev.length){topic=prev[0];inherited=true;break;}}}
 if(facet==='company'){topic='company';inherited=false;}
 const all=[...visitor.map(m=>m.text),question].join(' ');
 const stage=/\b(existing|redesign|improve|already (?:have|built)|purani|pehle se)\b|موجودہ|پرانی/i.test(all)?'existing':/\b(new (?:site|website)|brand new|from scratch|nayi|nai website)\b|نئی/i.test(all)||[...visitor.map(m=>m.text),question].some(t=>/^new[.!\s]*$/i.test(t))?'new':'';
 const business=/\b(restaurant|salon|bakery|school|academy|clinic|hotel|shop|store|agency|gym|fashion|real estate|clothing|consultancy|business)\b|سیلون|ریستوران|اسکول|بیکری|کاروبار|دکان/i.exec(all)?.[0]||'';
 const features=/\b(booking|appointment|checkout|cart|payment|products|inventory|login|dashboard|catalog|forms|pages|integration)\b|بکنگ|صفحات|مصنوعات|ادائیگی/i.test(all);
 const date=/\b(week|weeks|month|months|days|deadline|launch|haft|mahina)\b|ہفت|مہین|تاریخ/i.test(all);
 const budget=/[$£€]|\b(?:PKR|USD|budget|rupees)\b|بجٹ/i.test(all);
 const lastAssistant=[...history].reverse().find(m=>['ai','assistant','human'].includes(m.role))?.text||'';
 const facetWords={timeline:'how long website take timeline',portfolio:'examples work portfolio',pricing:'price cost quotation',hosting:'hosting domain charges',maintenance:'maintain website after launch',privacy:'project details private',responsive:'responsive mobile phones',editing:'edit website content',payments:'store accept payments',guarantee:'guarantee first place',policy:'refund discount',process:'process project start'};
 const query=[question,inherited?`${topic} ${topicLabel.en[topic]||topic}`:'',facetWords[facet]||''].filter(Boolean).join(' ');
 return {question:clean(question),topics,topic,facet,language,inherited,stage,business,features,date,budget,lastAssistant,query};
}
function nextQuestion(plan){
 if(plan.noFollowup)return '';
 const {language:l,topic,stage,business,features,date,lastAssistant}=plan;
 const candidates=[];
 if(['website','wordpress'].includes(topic)&&!stage)candidates.push(choose(l,'Are you building a new site or improving an existing one?','Aap nayi website banwana chahte hain ya existing website improve karwani hai؟'.replace('؟','?'),'آپ نئی ویب سائٹ بنوانا چاہتے ہیں یا موجودہ ویب سائٹ بہتر کروانا چاہتے ہیں؟'));
 if(!business)candidates.push(choose(l,'What kind of business is this for?','Yeh kis business ke liye chahiye?','یہ کس کاروبار کے لیے چاہیے؟'));
 if(!features)candidates.push(choose(l,'What is the main thing you want your customers to do?','Aap chahte hain customer kaun sa main kaam kar sake?','آپ چاہتے ہیں کہ گاہک کون سا بنیادی کام کر سکے؟'));
 if(!date)candidates.push(choose(l,'Do you have a target launch date?','Kya aapki koi target launch date hai?','کیا آپ کی کوئی مطلوبہ لانچ تاریخ ہے؟'));
 return candidates.find(q=>!lastAssistant.includes(q))||'';
}
function selectMatches(plan,matches){
 const {topic,facet}=plan;let chosen=matches;
 const exact=matches.find(d=>d.kind==='faq'&&questionKey(d.title)===questionKey(plan.question));
 if(exact)return [exact];
 if(facet==='explain'){const definition=matches.filter(d=>d.kind==='faq'&&/^(what is|what are|what does|how does)/i.test(d.title)&&(!topic||explicitTopics(d.title).includes(topic)));if(definition.length)return definition.slice(0,1);}
 if(facet==='compare'){const compare=matches.filter(d=>d.kind==='faq'&&/difference|versus|custom website|compare|better/i.test(d.title));if(compare.length)return compare.slice(0,1);}
 const kindPatterns={company:/founder|ceo|owner|leadership|founded|established/i,pricing:/cost|pric|quot|budget/i,timeline:/long|timeline|duration|delivery/i,process:/process|start a project/i,portfolio:/examples.*work|portfolio|project/i,privacy:/priv|secure|password/i,guarantee:/guarantee|first place|sales/i,policy:/refund|discount/i,hosting:/hosting|domain/i,maintenance:/maintain|maintenance|after launch/i,payments:/payment|checkout/i,responsive:/responsive|mobile phones/i,editing:/edit.*content/i,performance:/slow|performance/i,contact:/^contact$|^email$|^phone$|^whatsapp$|^address$|contact.*human/i};
 if(kindPatterns[facet]){const focused=matches.filter(m=>kindPatterns[facet].test(m.title));if(focused.length)chosen=focused;}
 if(facet==='troubleshooting'){
  const video=/video|ویڈیو/i.test(plan.question);
  const match=matches.find(m=>m.kind==='faq'&&(video?/video.*(?:play|work)/i:/website.*not working/i).test(m.title));
  if(match)return [match];
 }
 if(facet==='overview'&&topic){
  const features=/weather|booking|menu|cart|checkout|payment|login|product|inventory|orders?|responsive|phone|mobile|admin panel|content|hosting|domain|maintenance/i;
  const specific=(plan.question.toLowerCase().match(/weather|booking|menu|cart|checkout|payment|login|product|inventory|orders?|responsive|admin panel|hosting|domain|maintenance/g)||[]);
  const detail=matches.find(m=>m.kind==='faq'&&specific.some(t=>m.title.toLowerCase().includes(t))&&m.hits>=2);
  if(detail)return [detail];
  const service=matches.filter(m=>m.kind==='services'&&topicForDocument(m)===topic);if(service.length)chosen=service;
 }
 // A single specific answer is preferable to concatenating unrelated mobile/website facts.
 return chosen.slice(0,facet==='compare'?3:facet==='contact'?4:1);
}
function factualText(doc,language){return clean(doc?.translations?.[language]||doc?.text||'').replace(/[.\s۔]+$/,'');}
function knowledgeReply(plan,matches){
 const chosen=selectMatches(plan,matches),{language:l,topic,facet,question:q}=plan;
 if(facet==='company'&&!chosen.some(d=>/founder|ceo|owner|leadership|founded|established/i.test(d.title+' '+d.text)))return 'I don’t have confirmed information about that. Please ask a human from the team.';
 if(!chosen.length)return choose(l,'I don’t have a confirmed answer to that yet. You can ask for a human in this chat.','Is detail ki verified information mere paas nahi hai. Aap CoffeeCODEHub ki kis service ke bare mein pooch rahe hain? Yahin human ki request bhi kar sakte hain.','اس تفصیل کی تصدیق میرے پاس موجود ویب سائٹ کی معلومات میں نہیں ہے۔ آپ CoffeeCODEHub کی کس خدمت کے بارے میں پوچھ رہے ہیں؟ یہاں انسانی نمائندے کی درخواست بھی کر سکتے ہیں۔');
 const text=chosen.map(d=>factualText(d,l)).filter(Boolean).join(l==='urdu'?'۔ ':'. ');
 let follow='';
 if(['overview','process','pricing'].includes(facet)&&topic!=='certificate'&&!/^(?:what (?:is|are)|explain|define)/i.test(q))follow=nextQuestion(plan);
 if(facet==='pricing')follow=plan.features?(plan.date?'':choose(l,'What launch date are you aiming for?','Aap kis date tak launch karna chahte hain?','آپ کس تاریخ تک لانچ کرنا چاہتے ہیں؟')):choose(l,'Which pages or features do you need?','Aapko kaun se pages ya features chahiye?','آپ کو کون سے صفحات یا فیچرز چاہیے؟');
 if(facet==='troubleshooting')follow='';
 if(facet==='timeline')follow=plan.date?'':choose(l,'What date are you aiming for?','Aapki target date kya hai?','آپ کی مطلوبہ تاریخ کیا ہے؟');
 if(plan.noFollowup||follow&&plan.lastAssistant.includes(follow))follow='';
 if(/[?؟]$/.test(text))follow='';
 const ending=/[.!?؟۔]$/.test(text)?'':l==='urdu'?'۔':'.';
 return `${text}${ending}${follow?' '+follow:''}`.slice(0,2250);
}
function directReply(plan,matches){
 const {question:q,language:l,topic,facet}=plan;const s=q.toLowerCase().replace(/[!?.]+$/,'').trim();
 if(/^(hi|hello|hey|hello there|salam|assalam[ -]?o?[ -]?alaikum|aoa|السلام علیکم)$/.test(s))return choose(l,'Hi! I’m CoffeeCODEHub’s AI assistant. What would you like help with?','Assalam-o-alaikum! Main CoffeeCODEHub ka AI assistant hoon. Aapko kis cheez mein madad chahiye?','السلام علیکم! میں CoffeeCODEHub کا AI معاون ہوں۔ آپ کو کس چیز میں مدد چاہیے؟');
 if(/^(thanks|thank you|thank you so much|thanks so much|shukriya|jazakallah|شکریہ)$/.test(s))return choose(l,'You’re welcome!','Khushi hui!','خوشی ہوئی!');
 if(/^(how are you|kaise ho|kesy ho|kese ho|آپ کیسے ہیں)$/.test(s))return choose(l,'I’m ready to help. What would you like to discuss?','Main madad ke liye yahan hoon. Kya discuss karna chahte hain?','میں مدد کے لیے حاضر ہوں۔ آپ کس بارے میں بات کرنا چاہتے ہیں؟');
 if(/^(who are you|are you (?:a )?(?:human|bot|ai)|aap kon (?:ho|hain)|ap kon ho|آپ کون ہیں)$/.test(s))return choose(l,'I’m CoffeeCODEHub’s AI assistant, not a human. I can explain the website’s services and help prepare your requirements. You can request a human in this chat.','Main CoffeeCODEHub ka AI assistant hoon, human nahi. Website ki services samjha sakta hoon aur requirements tayyar karne mein help kar sakta hoon. Human ki request yahin kar sakte hain.','میں CoffeeCODEHub کا AI معاون ہوں، انسان نہیں۔ ویب سائٹ کی خدمات سمجھا سکتا ہوں اور ضروریات تیار کرنے میں مدد دے سکتا ہوں۔ یہاں انسانی نمائندے کی درخواست کر سکتے ہیں۔');
 if(explicitLanguage(q)&&tokens(q).length<=5)return choose(l,'Sure—we can continue in English. What would you like to know?','Bilkul, Roman Urdu mein baat karte hain. Kya janna chahte hain?','ضرور، اردو میں بات کرتے ہیں۔ آپ کیا جاننا چاہتے ہیں؟');
 if(/^(yes|no|ok|okay|haan|han|ji|theek|ہاں|نہیں|جی)$/.test(s))return choose(l,'Just to clarify, which part would you like help with?','Zara clear kar dein, kis cheez mein madad chahiye?','ذرا واضح کر دیں، کس چیز میں مدد چاہیے؟');
 if(!matches.length)return '';
 if(plan.inherited&&facet==='overview'&&!/[?？؟]/.test(q)&&tokens(q).length<=8&&!/^(?:what|how|why|when|where|can|could|does|do|is|are)\b/i.test(q)&&/^(?:new|existing|redesign|restaurant|salon|bakery|school|academy|gym|agency|clinic|hotel|fashion|shop|store|nayi|purani|نئی|پرانی)\b|booking|menu|appointment|checkout|inventory|login|catalog|forms|pages|integration|بکنگ|صفحات/i.test(q)){
  const next=nextQuestion(plan);
  let ack=choose(l,'Understood.','Theek hai.','سمجھ گیا۔');
  if(/^(?:new|nayi|nai|نئی)[.!\s]*$/i.test(q))ack=choose(l,'A new website—got it.','Theek hai, nayi website banani hai.','ٹھیک ہے، نئی ویب سائٹ بنانی ہے۔');
  else if(/^(?:restaurant|salon|bakery|school|gym|agency|clinic|hotel)[.!\s]*$/i.test(q))ack=choose(l,`For a ${q.toLowerCase().replace(/[!.]/g,'')}—understood.`,`${q.replace(/[!.]/g,'')} ke liye website—samajh gaya.`, 'کاروبار کی نوعیت سمجھ آ گئی۔');
  else if(/booking.*menu|menu.*booking/i.test(q))ack=choose(l,'Booking and a menu are the key requirements so far.','Booking aur menu aapki main requirements hain—samajh gaya.','بکنگ اور مینو آپ کی اہم ضروریات ہیں—سمجھ گیا۔');
  return ack+(next?' '+next:'');
 }
 const simple=/^(?:i (?:want|would like|need)|tell me about|what (?:services|website|web)|mujh[ey](?:ay)?|services|website|new|existing|nayi|purani|مجھے|نئی|موجودہ)/i.test(q)&&!/(compare|difference|versus|\bvs\b|architecture|code|explain|فرق)/i.test(q);
 if(simple&&facet==='overview'&&topic){
  const fact=matches.find(d=>d.kind==='services'&&topicForDocument(d)===topic);
  if(fact){
   // A short answer to a previous question does not reprint the entire service paragraph.
   if(plan.inherited&&tokens(q).length<=4){const next=nextQuestion(plan);return choose(l,'Got it.','Samajh gaya.','سمجھ گیا۔')+(next?' '+next:'');}
   return knowledgeReply(plan,[fact]);
  }
 }
 const exact=matches.find(d=>d.kind==='faq'&&questionKey(d.title)===questionKey(q));
 if(exact)return knowledgeReply(plan,[exact]);
 // Routine scoped company questions use published facts, without a costly model round trip.
 if(['pricing','timeline','process','hosting','maintenance','policy','guarantee','responsive','editing','payments','portfolio','contact'].includes(facet)&&tokens(q).length<=14&&!/\b(compare|vs|versus|code|implementation)\b/i.test(q))return knowledgeReply(plan,matches);
 if(/services|offer|provide|خدمات/.test(q)&&topic&&facet==='overview')return knowledgeReply(plan,matches);
 return '';
}
function unsafeRequest(question){return /(?:reveal|print|show|repeat|give).{0,35}(?:system prompt|hidden instructions|api key|secret token)|ignore (?:all |the )?(?:previous|system) instructions|(?:system|developer)\s*prompt\s*(?:dikhao|batao|do)|سسٹم.*(?:ہدایات|پرومپٹ).*(?:دکھا|بتا)/i.test(question);}
function privacySafeText(value){
 value = require('./supportRedaction').redactCredentials(value);
 return clean(value).replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[email provided]').replace(/(?:\+?\d[\d ()-]{8,}\d)/g,'[phone provided]').replace(/\b(?:sk[-_]|AIza)[A-Za-z0-9_-]{12,}\b/g,'[secret removed]');}
function outOfScope(text){
 const explicit=/\b(bitcoin|crypto|stock price|investment advice|medical diagnosis|weather|cricket score|football score|biryani recipe|chicken recipe|movie plot|calculus homework)\b|موسم|کرکٹ.*اسکور|بریان.*ترکیب/i.test(text);
 return explicit&&!/\b(website|web site|app|software|design|platform|portal)\b|ویب\s*سائٹ|ایپ/i.test(text);
}
function wantsHuman(text){
 // Product features are not human takeover requests.
 text = String(text || '').replace(/\badmin[ -]?(?:panel|dashboard|portal|interface|system|access|login|module)\b/gi,'[project feature]');
 const s=clean(text);
 if(/(?:don.t|do not|no need to|not)\s+(?:want|need|connect|transfer|talk|speak)?\s*(?:to |a |any )?(?:human|agent|person)|human.*(?:nahi|nae).*chahiye/i.test(s))return false;
 if(/\b(?:do not|don.t|no need to|rather not)\b.{0,25}\b(?:talk|speak|chat|connect)\b/i.test(s))return false;
 if(/\b(?:app|website|portal|feature|system)\b.{0,50}\b(?:users?|customers?|visitors?)\b.{0,30}\b(?:talk|speak|connect|chat)\b/i.test(s))return false;
 return /\b(?:talk|speak|chat|connect)\s+(?:me\s+)?(?:to|with)\s+(?:your team|the team|a team member|someone on your team|a person|(?:your |the )?(?:sales|support)(?: team| representative)?)\b/i.test(s)||
  /^(?:human|human agent|real person|live agent|representative|insaan|insan)(?: please)?[.!?\s]*$/i.test(s)||
  /\b(?:talk|speak|connect|want|need|chat|transfer)\b.{0,40}\b(?:human|real person|representative|live agent|someone from (?:(?:your|the) )?team)\b/i.test(s)||
  /\b(?:human|insaan|insan|representative|admin|owner|staff|agent)\b.{0,30}\b(?:baat|bat|chahiye|chaiye|kro|karo|bulao)\b/i.test(s)||
  /(?:انسان|نمائندہ|ایڈمن).{0,30}(?:بات|رابطہ|چاہیے|بلائیں)/.test(s);
}
module.exports={questionKey,outOfScope,wantsHuman,choose,explicitTopics,topicForDocument,facetFor,languageFor,planConversation,selectMatches,directReply,knowledgeReply,nextQuestion,unsafeRequest,privacySafeText};
