'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {compileWebsiteSources}=require('../services/websiteSources');
const {answerWebsiteQuestion}=require('../services/websiteAssistant');
const {bookingUrl,publicSources}=require('../services/supportLinks');
const {contactPayload}=require('../services/supportLead');
const {wantsHuman}=require('../services/supportDialogue');
const {model}=require('./support-memory-store.cjs');
const load=require('./load-mocked.cjs');
const documents=compileWebsiteSources();
const ask=(question,history=[],docs=documents)=>answerWebsiteQuestion(question,history,{documents:docs,knowledgeOnly:true});
test('service scheduling questions use the service page including actual planning ranges',async()=>{
 const r=await ask('What is the schedule for video editing?');
 assert.equal(r.intent,'timeline');assert.deepEqual(r.sources.map(d=>d.url),['/services/video-editing']);
 assert.match(r.text,/3–7 business days/);assert.match(r.text,/planning ranges/i);assert.equal(r.action,undefined);
 const follow=await ask('Kitnay din lagen ge?',[{role:'visitor',text:'Mujhe Android app chahiye'}]);
 assert.match(follow.text,/8–16/);assert.match(follow.sources[0].url,/mobile-app/);
});
test('unsupported SEO pricing and company leadership do not quote a different service or founder',async()=>{
 const result=await ask('SEO ki qeemat kya hai?');assert.equal(result.sources.length,0);assert.match(result.text,/quotation/i);
 const noAnswer=await ask('Who is your CEO?');assert.equal(noAnswer.sources.length,0);
 const withTeam=compileWebsiteSources({team:[{name:'Example Person',designation:'CEO',bio:'Leads the studio.'}]});
 const answer=await ask('Who is your CEO?',[],withTeam);assert.equal(answer.sources[0].title,'Example Person');assert.match(answer.text,/Example Person/i);
});
test('a desired booking feature keeps AI control; an explicit invitation hands off',async()=>{
 for(const question of ['Can you build a website with appointment booking?','A website where patients can book an appointment','I do not want a meeting. Tell me about your services.']){
  const r=await ask(question);assert.equal(r.action,undefined,question);
 }
 assert.equal((await ask('Can we book a call with you?')).action,'human-handoff');
 assert.equal(wantsHuman('I would like to speak to your team.'),true);
 assert.equal(wantsHuman('I do not want to talk to your team.'),false);
});
test('public phone uses the contact page and prefers the owner’s current public value',async()=>{
 const r=await ask('What is your WhatsApp number?');assert.equal(r.sources[0].url,'/contact');assert.match(r.text,/0311 4909975/);
 const docs=compileWebsiteSources({site:{phone:'0123456789'}});const c=await ask('What is your WhatsApp number?',[],docs);assert.match(c.text,/0123456789/);assert.doesNotMatch(c.text,/0311 4909975/);
});
test('booking URLs and saved website source links allow only the expected public destinations',()=>{
 for(const link of ['https://calendly.com/test-team/consultation','https://calendar.google.com/calendar/appointments/schedules/abc','https://calendar.app.google/abcdef'])assert.equal(bookingUrl(link),link);
 for(const link of ['http://calendly.com/test','https://calendar.google.com/admin','https://calendly.com.evil.test/team','https://user:password@calendly.com/team','https://calendly.com/team?redirect=other','javascript:void(0)'])assert.equal(bookingUrl(link),'');
 const rows=publicSources([{title:'A',url:'/services/video-editing'},{title:'B',url:'/services/video-editing'},{title:'Private',url:'/admin'},{title:'Unsafe',url:'//calendar.test'},{title:'FAQ only',url:''}]);
 assert.deepEqual(rows,[{title:'A',url:'/services/video-editing'}]);
});
test('query strings and fragments stay out of lead and notification page references',()=>{
 const data=contactPayload({email:'visitor@example.test',phone:'+12025550123',pageUrl:'https://site.example/application?id=private#token'});
 assert.equal(data.pageUrl,'https://site.example/application');
});
test('index keeps published records beyond page 500; a failed service query does not re-publish defaults',async()=>{
 const blogs=model();
 for(let i=0;i<506;i++)await blogs.create({status:'published',title:'Article '+i,slug:'article-'+i,content:'Published item '+i});
 const empty=model();const mocks={mongoose:{connection:{readyState:1}}};
 for(const name of ['SiteSettings','Homepage','Service','AssistantKnowledge','Project','TeamMember'])mocks['../models/'+name]=empty;
 mocks['../models/Blog']=blogs;
 let serviceFailure=false;
 mocks['../models/Service']={find(q){if(serviceFailure)throw Error('fixture');return empty.find(q);}};
 const source=load('services/websiteSources.js',mocks);
 let data=await source.loadWebsiteSources();assert.equal(data.documents.filter(x=>x.kind==='blog').length,506);
 serviceFailure=true;data=await source.loadWebsiteSources({refresh:true});assert.equal(data.documents.some(x=>x.kind==='service-menu'),false);
 const learning=load('services/websiteLearning.js',{'./websiteSources':source});
 await assert.rejects(learning.trainCurrent(),/temporarily unavailable/);
});
test('fitted retrieval score influences the ordering of equally matched public excerpts',()=>{
 const docs=[
  {id:'broad',kind:'faq',url:'/about',title:'General discussion',text:'Kickoff milestones accessibility payment delivery research content audits support handover prototypes.'},
  {id:'precise',kind:'faq',url:'/about',title:'Planning',text:'Kickoff milestones. Kickoff milestones.'}
 ];
 const r=require('../services/websiteAssistant').matchQuestion('Explain kickoff milestones',[],docs);
 assert.equal(r[0].id,'precise');
});
test('indexing excludes hidden script text and retains the end of long published articles',()=>{
 const content='Published paragraph. '+'<script>hidden script token</script>'+(' long '+ 'x'.repeat(95)).repeat(1050)+' Final public passage.';
 const docs=compileWebsiteSources({blogs:[{slug:'long',title:'Long article',status:'published',content}]}).filter(d=>d.kind==='blog');
 assert.match(docs.at(-1).text,/Final public passage/);
 assert.ok(!docs.some(d=>d.text.includes('hidden script token')));
});
