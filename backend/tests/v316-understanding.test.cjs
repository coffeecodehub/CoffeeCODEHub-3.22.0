// Legacy conversation regression suite. Phase 2 website-only mode has its own tests.
process.env.SUPPORT_WEBSITE_ONLY='false';
const test=require('node:test');
const assert=require('node:assert/strict');
const ai=require('../services/supportModel');
const dialogue=require('../services/supportDialogue');
const understanding=require('../services/supportUnderstanding');
const knowledge=require('../services/supportKnowledge');
const history=[{role:'visitor',text:'I want a new website'},{role:'ai',text:'What kind of business is this for?'}];
const noNetwork=async()=>{throw new Error('Network must not run for this test');};
const ask=(q,h=history)=>ai.replyFromSupport(q,h,{knowledgeOnly:true,fetcher:noNetwork});
for(const q of ['asdfghjkl','qwerty','asdasd website qwerty','blah blah blah','!!!!!','12345','xxxxxxxxxxx','blue banana website pineapple']) {
 test(`nonsense does not become a website requirement: ${q}`,async()=>{
  const r=await ask(q);assert.equal(r.intent,'unclear');assert.match(r.text,/clear question|not sure/i);assert.doesNotMatch(r.text,/Understood|MERN|Android|new site|business is this for/);
 });
}
for(const q of ['what is your favourite food','Give me a pizza recipe','What is the weather tomorrow?','Who won the world cup?','What is Bitcoin price?','2+2']) {
 test(`off-topic question gets a polite boundary, not a service pitch: ${q}`,async()=>{
  const r=await ask(q);assert.equal(r.intent,'out_of_scope');assert.match(r.text,/outside|services/);assert.doesNotMatch(r.text,/Understood|MERN|quote|prices depend/i);
 });
}
test('rudeness without a real question is redirected politely',async()=>{
 const r=await ask('you are stupid');assert.equal(r.intent,'abuse');assert.match(r.text,/respectful/);assert.doesNotMatch(r.text,/you are (?:stupid|invalid)|understood/i);
});
test('a frustrated visitor with an actual website fault still gets help',async()=>{
 const r=await ask('My website is fucking slow');assert.notEqual(r.intent,'abuse');assert.match(r.text,/images|hosting|slow/i);assert.doesNotMatch(r.text,/respectful/);
});
test('complaint about a wrong reply asks for clarification',async()=>{
 assert.match((await ask('why are you not understanding me')).text,/missed your point|exact question/);
});
test('explicit stop asking questions request is respected in subsequent answers',async()=>{
 const h=[...history,{role:'visitor',text:'Do not ask me more questions. Just answer.'},{role:'ai',text:'Understood.'}];
 const r=await ask('How much does a website cost?',h);assert.doesNotMatch(r.text,/\?/);assert.match(r.text,/price|quote/i);
});
test('Roman Urdu input receives simple English by default',async()=>{
 const r=await ask('mujhe website banwani hai',[]);assert.match(r.text,/We build websites/);assert.doesNotMatch(r.text,/\b(?:hai|hain|mujhe|karna)\b|[\u0600-\u06ff]/);
});
test('Urdu input is understood and answered in English by default',async()=>{
 const r=await ask('مجھے ویب سائٹ بنوانی ہے',[]);assert.match(r.text,/websites/);assert.doesNotMatch(r.text,/[\u0600-\u06ff]/);
});
test('optional auto language mode remains available without changing the UI',async t=>{
 const old=process.env.SUPPORT_REPLY_LANGUAGE;process.env.SUPPORT_REPLY_LANGUAGE='auto';t.after(()=>{if(old===undefined)delete process.env.SUPPORT_REPLY_LANGUAGE;else process.env.SUPPORT_REPLY_LANGUAGE=old;});
 assert.match((await ask('مجھے ویب سائٹ بنوانی ہے',[])).text,/[\u0600-\u06ff]/);
});
test('service negation and a corrected intent do not select the rejected service',async()=>{
 for(const q of ['I need a website not an app','I do not need an app. I want a website','I wanted an app but now I need a website']){
  assert.equal(dialogue.explicitTopics(q)[0],'website');const r=await ask(q,[]);assert.match(r.text,/websites/);assert.doesNotMatch(r.text,/Android|iPhone|Flutter|blank screen/);
 }
});
test('a mobile website fault is not answered as a mobile-app sales question',async()=>{
 const q='my website does not work on mobile';assert.equal(dialogue.explicitTopics(q)[0],'website');assert.equal(dialogue.facetFor(q),'troubleshooting');
 const r=await ask(q);assert.match(r.text,/error|blank screen|problem/);assert.doesNotMatch(r.text,/build apps|Android/);assert.doesNotMatch(r.text,/\?\./);
});
test('a question about a feature price answers pricing rather than just feature definitions',async()=>{
 const r=await ask('How much to add a shopping cart?');assert.match(r.text,/price|quote/i);assert.doesNotMatch(r.text,/USD\s*\d|\$\d/);
});
test('GEO and SEO remain distinct even though retrieval has search aliases',async()=>{
 const r=await ask('What is GEO?',[]);assert.match(r.text,/GEO.*AI search/);assert.doesNotMatch(r.text,/SEO means/);
 assert.match((await ask('What is SEO?',[])).text,/SEO means/);
});
test('a weather website feature is in scope while weather forecasts are not',async()=>{
 const r=await ask('Can I add weather to a website?',[]);assert.notEqual(r.intent,'out_of_scope');assert.match(r.text,/weather data service/);assert.doesNotMatch(r.text,/will be sunny/);
});
test('private account requests do not claim access to personal records',async()=>{
 const r=await ask('What is my order status?');assert.equal(r.intent,'private-status');assert.match(r.text,/can’t view private/);assert.doesNotMatch(r.text,/delivered|shipped|approved/);
});
test('missing owner facts are not replaced by a generic website overview',async()=>{
 const r=await ask('Who owns CoffeeCODEHub?');assert.match(r.text,/confirmed information|human/);assert.doesNotMatch(r.text,/build websites|Android/);
});
test('custom exact FAQs are answered even without a predefined service keyword',async()=>{
 const r=await ai.replyFromSupport('Do you offer accessibility audits for museums?',[],{knowledgeOnly:true,documents:[{kind:'faq',title:'Do you offer accessibility audits for museums?',text:'Please ask the team to confirm museum audit availability.'}],fetcher:noNetwork});
 assert.match(r.text,/museum audit/);
});
test('an unfamiliar business name is not called invalid',()=>{
 const r=understanding.assessMessage('Xylofy Ventures',history);assert.equal(r.kind,'project');
});
test('numeric page-count replies are valid only with relevant context',()=>{
 assert.equal(understanding.assessMessage('5',[...history,{role:'ai',text:'How many pages do you need?'}]).kind,'project');
 assert.equal(understanding.assessMessage('5',[]).kind,'unclear');
});
test('five-turn project conversation retains details through an invalid interlude',async()=>{
 const h=[];
 for(const q of ['I need a website','new','restaurant','asdfghjkl','booking and a menu','How much will it cost?']){
  const r=await ask(q,h);h.push({role:'visitor',text:q},{role:'ai',text:r.text,replyMode:r.mode});
 }
 assert.match(h.at(-1).text,/price|quote/i);assert.doesNotMatch(h.at(-1).text,/new site or|kind of business|Android/);
});
test('model prompt uses simple English and tells the model not to pretend to understand',()=>{
 const prompt=ai.buildSupportPrompt('website',knowledge.retrieve('website'),'website','en');
 assert.match(prompt,/Reply in English/);assert.match(prompt,/simple everyday words/);assert.match(prompt,/never pretend to understand/);assert.match(prompt,/NOT a human/);assert.ok(prompt.length<14000);
});
test('a negative human request is not a transfer request',()=>{
 assert.equal(dialogue.wantsHuman('I do not want a human'),false);assert.equal(dialogue.wantsHuman('I want a human'),true);
});
test('all default English service replies use clear language without the old marketing jargon',async()=>{
 for(const q of ['Website development','UI/UX design','Mobile app development','Software development','SEO and GEO','Branding and strategy']){
  const r=await ask(q,[]);assert.doesNotMatch(r.text,/leverage|scalable|robust|seamless|stakeholder|omnichannel/i);assert.ok(r.text.length<650,q);
 }
});
