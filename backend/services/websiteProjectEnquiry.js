'use strict';

const {facetFor}=require('./supportDialogue');
const {suppressFollowups}=require('./supportUnderstanding');
const {cleanAnswerText,normalize,mernScope}=require('./websiteAnswerPlan');
const {services}=require('./supportServiceGuide');

const webService=services.find(service=>service.key==='website');
const webUrls=new Set([webService.slug,...(webService.aliases||[])].map(slug=>'/services/'+slug));
const website=/\b(?:web\s?site|site|web\s?app(?:lication)?)\b|ویب\s?سائٹ/i;
const purchase=/\b(?:need|want|looking for|would like|interested in|can you (?:help (?:me|us) (?:to )?)?(?:build|make|create|design)|(?:build|make|create|design) (?:me|us)|can (?:i|we) get|banwa\w*|bnwa\w*|banan[ai]|bnan[ai]|chah\w*|chaiye|chaheye)\b|چاہیے|بنوان/iu;
const orders=/\b(?:sell(?:ing)?(?: my| our)? (?:products?|goods|online)|online (?:orders?|shop|store)|(?:take|accept|receive|place) orders|checkout|e[- ]?commerce)\b/i;
const enquiries=/\b(?:enquir(?:y|ies)|inquir(?:y|ies)|leads?|contact form|get in touch|show(?:case)? (?:my|our) work|portfolio)\b/i;
const bookings=/\b(?:booking|bookings|appointments?)\b/i;
const business=/^(?:(?:it['’]s |this is |a (?:web\s?site|site) )?for (?:my |our |an? )?([\p{L}\d -]{2,45})|(?:my |our |a |an )?(bakery|restaurant|salon|clinic|school|agency|shop|store|business|portfolio))\s*[.!]?$/iu;

const prompts={
 en:{
  discovery:'What should visitors be able to do first: see your work, ask for a quote, or place an order?',
  business:'When someone visits your site, would you like them to browse what you offer, send an enquiry, or order online?',
  orders:'For online orders, should customers pay at checkout or send you the order for confirmation?',
  paymentMethod:'How many products would you like customers to choose from at launch?',
  features:'Which of those features does the team need to include in the first release, and which can wait?',
  bookings:'For bookings, should visitors choose an available slot or send you a preferred time for approval?',
  enquiries:'What details would you like a potential customer to send you through the site?',
  price:'The team can provide a confirmed quotation once the scope is clear.',
  mern:'For your MERN project, which features should the team price first, such as customer accounts, an admin dashboard or payments?',
  quote:'Which pages or features would you like included in the quotation?',
  noMern:'I don’t have a published price that I can quote for this MERN project.'
 },
 roman:{
  discovery:'Aap chahte hain visitor sab se pehle aap ka kaam dekhe, quotation maange ya order de?',
  business:'Aap ki site par customer aap ki services dekhe, enquiry bheje ya online order de?',
  orders:'Online orders ke liye customer checkout par payment kare ya order pehle aap se confirm karwaye?',
  paymentMethod:'Launch par customer kitne products mein se chun sakenge?',
  features:'Kaun se features pehli release mein zaroori hain aur kaun se baad mein shamil ho sakte hain?',
  bookings:'Booking ke liye visitor khali slot chune ya apna pasandeeda waqt aap ko bheje?',
  enquiries:'Aap chahte hain customer website ke zariye aap ko kaun si details bheje?',
  price:'Requirements milne par team quotation confirm kar sakti hai.',
  mern:'MERN project ke quote mein pehle kya shamil karein: customer accounts, admin dashboard ya payments?',
  quote:'Quotation mein kaun se pages ya features shamil karein?',
  noMern:'Mujhe is MERN project ke liye koi published rate nahi mila.'
 },
 urdu:{
  discovery:'آپ چاہتے ہیں کہ وزیٹر پہلے آپ کا کام دیکھے، قیمت پوچھے یا آرڈر دے؟',
  business:'آپ کی ویب سائٹ پر گاہک آپ کی خدمات دیکھیں، پیغام بھیجیں یا آن لائن آرڈر دیں؟',
  orders:'کیا گاہک آرڈر کے ساتھ ادائیگی کریں یا آرڈر کی تصدیق آپ خود کریں گے؟',
  paymentMethod:'آغاز میں گاہک کتنی مصنوعات میں سے انتخاب کریں گے؟',
  features:'پہلی ریلیز میں کون سی خصوصیات ضروری ہیں اور کون سی بعد میں شامل کی جا سکتی ہیں؟',
  bookings:'بکنگ کے لیے وزیٹر دستیاب وقت منتخب کریں یا اپنا پسندیدہ وقت آپ کو بھیجیں؟',
  enquiries:'آپ چاہتے ہیں کہ ممکنہ گاہک ویب سائٹ کے ذریعے آپ کو کون سی معلومات بھیجیں؟',
  price:'ضروریات واضح ہونے پر ٹیم قیمت کی تصدیق کر سکتی ہے۔',
  mern:'آپ کے MERN پروجیکٹ کی قیمت میں کون سی خصوصیات شامل ہوں، مثلاً کسٹمر اکاؤنٹس، ایڈمن ڈیش بورڈ یا ادائیگیاں؟',
  quote:'قیمت میں کون سے صفحات یا خصوصیات شامل کی جائیں؟',
  noMern:'اس MERN پروجیکٹ کے لیے مجھے شائع شدہ قیمت نہیں ملی۔'
 }
};

function projectStage(question,history){
 const facet=facetFor(question);
 if(!['overview','payments','contact','portfolio'].includes(facet))return '';
 const explicit=website.test(question)&&purchase.test(question)&&!/^\s*(?:why|what|how|which|when)\b/i.test(question);
 const previous=[...history].reverse().find(row=>['ai','assistant','human'].includes(row.role));
 const lastIntent=previous?.role==='human'?'':previous?.replyIntent||previous?.intent||'';
 const isStatement=!/[?؟]|^(?:do|does|how|what|can|when|why|which|who|is|are)\b/i.test(question);
 if(isStatement&&lastIntent==='website-project-orders'&&/\b(?:cash|card|checkout|confirm|confirmation|online payment|pay(?:ment)? on delivery|bank transfer|cod)\b/i.test(question))return 'paymentMethod';
 if(isStatement&&lastIntent==='pricing'&&/\b(?:accounts?|dashboards?|logins?|payments?|integrations?|checkout|orders?)\b/i.test(question))return 'features';
 if(!explicit&&(!lastIntent.startsWith('website-project-')||!isStatement))return '';
 if(orders.test(question))return 'orders';
 if(enquiries.test(question))return 'enquiries';
 if(bookings.test(question))return 'bookings';
 if(explicit)return 'discovery';
 if(business.test(question))return 'business';
 return '';
}

function sourceExcerpt(doc){
 if(!doc)return '';
 const sentences=cleanAnswerText(doc.text,600).match(/[^.!?]+[.!?]+(?:\s|$)|.+$/g)||[];
 return sentences.slice(0,1).join('').trim();
}

function projectReply(stage,documents,lang,question,history){
 const docs=documents.filter(d=>d.kind==='services'&&normalize(d.title)===normalize(webService.title)||webUrls.has(d.url));
 const overview=docs.find(d=>d.kind==='services'&&!d.title.includes(':'));
 const focus=stage==='orders'&&docs.find(d=>d.kind==='faq'&&/e[- ]?commerce|online (?:store|orders?)|checkout/i.test(d.title));
 // A follow-up scopes the visitor's project. It does not need to repeat the service overview.
 const doc=focus||(stage==='discovery'?overview:null);
 const excerpt=sourceExcerpt(doc),ask=prompts[lang]||prompts.en;
 const quiet=suppressFollowups(question,history);
 if(quiet&&!excerpt)return null;
 let next=ask[stage];
 if(lang==='en'&&stage==='business'){
  const match=business.exec(question);
  const name=(match?.[1]||match?.[2]||'').trim();
  if(/^(?:bakery|restaurant|cafe|café)$/i.test(name))next=`For your ${name}, should visitors see a menu, ask about custom orders, or buy online?`;
  else if(name)next=`For your ${name}, should visitors browse what you offer, send an enquiry, or order online?`;
 }
 return {text:[excerpt,quiet?'':next].filter(Boolean).join('\n\n'),intent:'website-project-'+stage,used:excerpt?[doc]:[]};
}

function quoteReply(question,history,docs,lang){
 const visitorContext = history
   .filter(m => ['visitor','user'].includes(m.role))
   .map(m => m.text || m.content || '')
   .join(' ');

 const knownFeatures = /\b(menu|booking|admin panel|dashboard|checkout|login|payment|products|cms)\b/i.test(visitorContext);

 const publishedPrice = docs.some(d =>
   /[$£€₨₹]\s*\d|\b(?:PKR|USD|EUR|GBP|Rs\.?)\s*\d|\d\s*(?:rupees|dollars|PKR|USD)\b/i.test(d.text)
 );

 if (lang === 'roman' && !publishedPrice) {
   const text = knownFeatures
     ? 'Aapki batayi hui requirements note hain. Exact price project ke scope, design aur integrations par depend karti hai. Abhi koi confirmed fixed price available nahi hai. Hamari team requirements review karke quotation confirm kar sakti hai.'
     : 'Exact price project ke scope, design aur integrations par depend karti hai. Abhi koi confirmed fixed price available nahi hai. Team requirements review karke quotation confirm kar sakti hai. Aapke project ka scope kya hai?';

   return {
     text,
     used: [],
     intent: 'pricing'
   };
 }
 const copy=prompts[lang]||prompts.en;
 const mern=mernScope(question,history);
 const used=docs.slice(0,1);
 const evidence=used.length?cleanAnswerText(used[0].text,850):'';
 const specific=/\bmern\b/i.test((used[0]?.title||'')+' '+evidence);
 const lead=mern&&!specific?copy.noMern:'';
 const scope=lead&&evidence?sourceExcerpt(used[0]):evidence;
 const next=(knownFeatures||suppressFollowups(question,history))?'':mern?copy.mern:copy.quote;
 return {text:[lead,scope,specific||lead?'':copy.price,next].filter(Boolean).join(' '),used:scope?used:[],intent:'pricing'};
}

module.exports={projectStage,projectReply,quoteReply};
