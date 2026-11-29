'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {replyFromSupport}=require('../services/supportModel');
const {compileWebsiteSources}=require('../services/websiteSources');
const {requestsMeeting}=require('../services/websiteAnswerPlan');
const docs=compileWebsiteSources();
const ask=(text,history=[],documents=docs)=>replyFromSupport(text,history,{documents,knowledgeOnly:true});

test('the public chat scopes a site, understands a business and the next goal, then answers MERN pricing',async()=>{
 const history=[];
 async function send(text){
  history.push({role:'visitor',text});
  const reply=await ask(text,history);
  history.push({role:'ai',text:reply.text,replyIntent:reply.intent});
  return reply;
 }
 assert.equal((await send('hello')).intent,'greeting');
 const first=await send('i want to need a website');
 assert.deepEqual(first.sources.map(s=>s.title),['Website Development']);
 assert.match(first.text,/visitors.*\?/i);assert.doesNotMatch(first.text,/weeks|timeline/i);
 const business=await send('for my bakery');
 assert.match(business.text,/bakery.*order/i);assert.doesNotMatch(business.text,/timeline|find a confirmed answer/i);
 const goal=await send('online orders');
 assert.match(goal.text,/pay at checkout/i);assert.equal(goal.sources[0].url,'/services/web-development');
 assert.match((await send('cash on delivery')).text,/how many products/i);
 const rate=await send('how much to pay for mern stack');
 assert.equal(rate.intent,'pricing');assert.match(rate.text,/MERN.*features/);assert.match(rate.text,/Page count/);
 assert.deepEqual(rate.sources.map(s=>s.title),['What affects the price?']);
 assert.match((await send('accounts and payments')).text,/first release/i);
});
test('discovery scopes an enquiry even when a timeline is the only published website record',async()=>{
 const limited=docs.filter(d=>d.kind==='timeline');
 const r=await ask('I need a site for my company',[],limited);
 assert.equal(r.intent,'website-project-discovery');assert.match(r.text,/visitors.*\?/i);
 assert.doesNotMatch(r.text,/weeks|timeline|we build/i);assert.deepEqual(r.sources,[]);
 const updated=await ask('I need a new website',[],[{id:'new',url:'/services/web-development',kind:'services',title:'Business Websites',text:'We build accessible sites for local businesses.'}]);
 assert.match(updated.text,/accessible sites for local businesses/);assert.equal(updated.sources[0].id,'new');
});
test('custom MERN prices come from current approved content; unrelated package prices never cross over',async()=>{
 const other={id:'wp',kind:'faq',title:'WordPress pricing',url:'/services/web-development',text:'WordPress sites start at PKR 30000.'};
 const stack={id:'mern',kind:'faq',title:'MERN project pricing',url:'',text:'Our MERN prototype review costs PKR 2300.'};
 const supplied=await ask('how much to pay for mern stack',[],[other,stack]);
 assert.deepEqual(supplied.sources.map(d=>d.id),['mern']);assert.match(supplied.text,/2300/);assert.doesNotMatch(supplied.text,/30000|don’t have a published price/);
 const removed=await ask('and the price?',[{role:'visitor',text:'I need a MERN stack project'}],[other]);
 assert.equal(removed.sources.length,0);assert.match(removed.text,/MERN/);assert.doesNotMatch(removed.text,/30000/);
 const sparse=await ask('how much to pay for mern stack',[],[]);
 assert.match(sparse.text,/published price.*MERN.*features/);assert.deepEqual(sparse.sources,[]);
 const quiet=await ask('how much to pay for mern stack',[{role:'visitor',text:'Please do not ask me any questions'}],[]);
 assert.doesNotMatch(quiet.text,/\?/);
});
test('explicit developer meeting requests hand the thread to the team and request a timezone',async()=>{
 for(const text of ['i want to meeting with developer team','how i can meeting with develper','Can I meet your developers?','I want to meet with a developer','Developer se meeting krni hai']){
  const r=await ask(text);
  assert.equal(r.action,'human-handoff',text);assert.equal(r.intent,'meeting-request',text);
  assert.match(r.text,/timezone/);assert.match(r.text,/no meeting has been booked|abhi meeting book nahi hui/i);
 }
});
test('booking products, consultation deferrals and past meetings do not request a meeting',()=>{
 for(const text of ['I need a portal where customers can meet with developers','We want an app to book a meeting with your team','Developer se meeting nahi karni','Please cancel the meeting with your team','I want a recap of the meeting with developer team','I do not want to meet your developer','I need appointment booking on my website']){
  assert.equal(requestsMeeting(text),false,text);
 }
});
