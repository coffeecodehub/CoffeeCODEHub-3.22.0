const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const local=require('../services/localAgent');

test('grounded knowledge answers match meaningful questions, not arbitrary one-word overlaps',()=>{
 const knowledge={knowledgeItems:[{question:'How can I update my website content?',answer:'Use the CMS',tags:['content','admin']}]};
 assert.equal(local.matchKnowledge('how update website content',knowledge)?.answer,'Use the CMS');
 assert.equal(local.matchKnowledge('what is SEO?',knowledge),null);
 assert.equal(local.matchKnowledge('website',knowledge),null);
});

test('self-hosted inference does not call third-party APIs and receives public context only',async()=>{
 const previous={...process.env};
 try{
  process.env.ASSISTANT_AI_ENABLED='true';process.env.ASSISTANT_PROVIDER='self-hosted';process.env.ASSISTANT_LOCAL_MODEL='qwen2.5:3b';process.env.ASSISTANT_LOCAL_URL='http://127.0.0.1:11434';
  let seen;
  const reply=await local.respondLocal('What services do you offer?',{company:'CoffeeCODEHub',services:[{title:'Web Development'}]},[],'en',async(url,options)=>{seen={url:String(url),options};return {ok:true,json:async()=>({message:{content:'We provide website development.'}})};});
  assert.equal(reply,'We provide website development.');
  assert.equal(seen.url,'http://127.0.0.1:11434/api/chat');
  assert.ok(!seen.options.body.includes('OPENAI_API_KEY'));
 }finally{for(const key of ['ASSISTANT_AI_ENABLED','ASSISTANT_PROVIDER','ASSISTANT_LOCAL_MODEL','ASSISTANT_LOCAL_URL']){if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}}
});

test('admin knowledge endpoints require authentication',()=>{
 const route=read('routes/assistantKnowledgeRoutes.js');
 assert.match(route,/router\.use\(auth\)/);
 assert.match(route,/MAX|Maximum 100 knowledge entries/);
});

test('content updates broadcast public revision only after successful CMS mutations',()=>{
 const server=read('server.js');
 assert.match(server,/res\.statusCode>=200&&res\.statusCode<300/);
 assert.match(server,/contentEvents/);
 const events=read('routes/contentEventsRoutes.js');
 assert.match(events,/text\/event-stream/);
 assert.ok(!events.includes('tokenHash'));
});

test('service and About additional sections are plain text and bounded',()=>{
 const section=read('models/RichSection.js');
 assert.match(section,/maxLength:140/);
 assert.match(section,/maxLength:2200/);
 assert.ok(!section.includes('html'));
 assert.match(read('models/Service.js'),/RichSection/);
 assert.match(read('models/Homepage.js'),/RichSection/);
});
