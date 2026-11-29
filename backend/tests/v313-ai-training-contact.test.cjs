const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const loadMocked=require('./load-mocked.cjs');
const root=path.resolve(__dirname,'../..');
const {predictIntent}=require('../services/trainedIntent');
const {allowedModelUrl,buildSupportPrompt,replyFromOllama,baseFallback}=require('../services/supportModel');
const {contactPayload,saveSupportLead,updateSupportLead}=loadMocked('services/supportLead.js',{
 '../models/Lead':{findOneAndUpdate:async(q,update)=>({q,update}),updateOne:async(q,update)=>({q,update})},
 '../utils/validation':{validEmail:e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)}
});
test('real trained intent weights exist with 12 classes, correct public intent routing and no private data',()=>{
 const model=JSON.parse(fs.readFileSync(path.join(root,'backend/models-ai/coffeecodehub-intent-v1.json'),'utf8'));
 assert.equal(model.type,'tfidf-char-ngram-logistic-regression');
 assert.equal(model.classes.length,12);assert.ok(model.training_examples>=200);
 assert.equal(predictIntent('Can you build a website').intent,'website');
 assert.equal(predictIntent('Mujhe insaan se baat karni hai').intent,'human');
 assert.equal(predictIntent('What is your email address?').intent,'contact');
 assert.ok(!JSON.stringify(model).includes('ANTHROPIC_API_KEY'));
});
test('chat contact form refuses missing email or WhatsApp and validates length/format',()=>{
 for(const bad of [{email:'',phone:'+923111234567'},{email:'visitor@example.com',phone:''},
  {email:'no-at',phone:'03111234567'},{email:'visitor@example.com',phone:'123'},
  {email:'visitor@example.com',phone:'1234'.repeat(20)}])assert.throws(()=>contactPayload(bad));
 const good=contactPayload({name:'Example',email:'  Person@Example.com  ',phone:'+92 311 1234567',pageUrl:'https://example.com/contact'});
 assert.equal(good.email,'person@example.com');assert.equal(good.phone,'+92 311 1234567');
});
test('captured support contact becomes an idempotent admin lead with page URL and consent timestamp',async()=>{
 const conv={_id:'a'.repeat(24),email:'test@example.com',phone:'03111234567',name:'Visitor',pageUrl:'https://coffee.test/about',consentAt:new Date()};
 const r=await saveSupportLead(conv);
 assert.equal(r.q.supportConversation,conv._id);
 assert.equal(r.update.$setOnInsert.formData.pageUrl,'https://coffee.test/about');
 assert.equal(r.update.$setOnInsert.phone,'03111234567');
 assert.ok(r.update.$setOnInsert.consentAt);
 const updated=await updateSupportLead(conv,'What is your service price?');
 assert.equal(updated.update.$set.projectScopeDetails,'What is your service price?');
});
test('local Ollama URL is loopback-safe by default and rejects public hosts',()=>{
 assert.equal(allowedModelUrl('http://localhost:11434').pathname,'/api/chat');
 assert.throws(()=>allowedModelUrl('http://example.com:11434'));
 assert.throws(()=>allowedModelUrl('https://attacker@localhost:11434'));
});
test('Ollama receives website retrieval and visible human history without client credentials',async()=>{
 let payload,url;
 const result=await replyFromOllama('Do you build websites?',
  [{role:'visitor',text:'Do you build websites?'},{role:'human',text:'A human agent replied about the scope'}],
  [{title:'Web development',text:'CoffeeCODEHub builds websites',source:'website.json'}],
  'website',async(u,opts)=>{url=u.href;payload=JSON.parse(opts.body);return {ok:true,json:async()=>({message:{content:'Yes, we provide website development.'}})};});
 assert.equal(result.mode,'ollama-rag');assert.match(url,/localhost|127\.0\.0\.1/);
 assert.equal(payload.stream,false);assert.match(payload.messages[0].content,/CoffeeCODEHub builds websites/);
 assert.ok(JSON.stringify(payload).includes('A human agent replied about the scope'));
 assert.ok(!JSON.stringify(payload).includes('ANTHROPIC_API_KEY'));
});
test('published knowledge fallbacks disclose when a detail cannot be verified',()=>{
 assert.match(baseFallback([]),/confirmed answer/);
 assert.match(baseFallback([{text:'Responsive websites'}]),/Responsive websites/);
});
test('support chat frontend gates contact and backend queues owner alerts',()=>{
 const front=fs.readFileSync(path.join(root,'frontend/src/components/SupportChatPanel.jsx'),'utf8');
 const route=fs.readFileSync(path.join(root,'backend/routes/supportRoutes.js'),'utf8');
 assert.match(front,/required=\{k==='email'\|\|k==='phone'\}/);
 assert.match(front,/Phone number \(required\)/);
 assert.match(route,/contactPayload\(b\)/);
 assert.match(route,/saveSupportLead\(conversation\)/);
 const notices=fs.readFileSync(path.join(root,'backend/services/supportNotices.js'),'utf8');assert.match(notices,/New chat started on website/);
 assert.match(route,/noticeQueue\.kick\(\)/);
 assert.match(route,/replyState:human\?'human':'queued'/);
});
