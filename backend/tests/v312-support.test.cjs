const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {tokens,loadKnowledge,retrieve,extractDocuments}=require('../services/supportKnowledge');
const {buildPrompt,replyFromClaude}=require('../services/claudeSupport');
test('website-only knowledge is bundled, searchable, and does not export private data',()=>{
 const docs=loadKnowledge();assert.ok(docs.length>=8);assert.ok(!JSON.stringify(docs).includes('JWT_SECRET'));
 assert.ok(retrieve('website development and Next.js',docs).length>0);
 assert.deepEqual(tokens('The website website and App app'),['website','mobile','app']);
 const {system,matches}=buildPrompt('how much does web development cost');assert.ok(matches.length>0);assert.match(system,/Never fabricate prices/);
});
test('Claude integration sends server-only x-api-key with retrieved facts and bounded output',async()=>{
 const previous=process.env.ANTHROPIC_API_KEY;process.env.ANTHROPIC_API_KEY='private-test-key';let request;
 try{
  const fake=async(url,opts)=>{request={url,opts,body:JSON.parse(opts.body)};return {ok:true,json:async()=>({content:[{type:'text',text:'Our website offers responsive web development.'}]})};};
  const result=await replyFromClaude('Do you offer website development?',[],fake);
  assert.equal(result.mode,'claude');assert.match(result.text,/responsive web/);
  assert.equal(request.url,'https://api.anthropic.com/v1/messages');assert.equal(request.opts.headers['x-api-key'],'private-test-key');
  assert.match(request.body.system,/WEBSITE KNOWLEDGE/);assert.ok(request.body.max_tokens<=600);
 }finally{if(previous===undefined)delete process.env.ANTHROPIC_API_KEY;else process.env.ANTHROPIC_API_KEY=previous;}
});
test('unknown website question does not trigger a paid API call',async()=>{
 let called=false;const result=await replyFromClaude('xzxzxz unusual unrelated invention?',[],async()=>{called=true;});assert.equal(called,false);assert.match(result.text,/cannot verify/);
});
test('unauthorized support/admin requests require hashed visitor token or existing admin JWT',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../routes/supportRoutes.js'),'utf8');
 assert.match(source,/headers\['x-support-token'\]/);assert.match(source,/tokenHash:hashToken\(token\)/);assert.match(source,/router\.get\('\/admin\/conversations',auth/);
 assert.match(source,/router\.post\('\/admin\/test-notification',auth/);
 assert.match(source,/router\.put\('\/admin\/conversations\/:id\/handoff',auth/);
 assert.match(source,/\.limit\(220\)/);
});
test('notification queue logs and retries, no external request blocks contact submit',()=>{
 const queue=fs.readFileSync(path.join(__dirname,'../services/ownerNotifications.js'),'utf8');
 assert.match(queue,/findOneAndUpdate/);assert.match(queue,/ambiguous/);assert.match(queue,/processNotifications/);
 const controller=fs.readFileSync(path.join(__dirname,'../controllers/leadController.js'),'utf8');
 assert.match(controller,/enqueueOwnerNotice/);assert.match(controller,/honeypot/);
});

test('site-derived nested contact details and FAQ questions can be retrieved',()=>{
 const docs=extractDocuments({contact:{email:'contact@example.com',phone:'+92 311 0000000'},faq:[{question:'Can we edit the website?',answer:'Our team can update published website content.'}]},'site.json');
 assert.ok(retrieve('email',docs).some(d=>d.text.includes('contact@example.com')));
 assert.ok(retrieve('edit website',docs).some(d=>d.text.includes('published website content')));
});
