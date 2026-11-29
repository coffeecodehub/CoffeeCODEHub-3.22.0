const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const net=require('node:net');const {once}=require('node:events');
const load=require('./load-mocked.cjs');const {model}=require('./support-memory-store.cjs');const {historyForTurn,modelMessages}=require('../services/supportHistory');const ai=require('../services/supportModel');const guide=require('../services/supportServiceGuide');const services=require('../services/serviceCatalog');
const root=path.resolve(__dirname,'../..');
function notificationsFixture(sender=async()=>({id:'accepted-test-id'})){
 const C=model({mode:'auto',status:'open',contactNoticePending:false});const M=model({noticeState:'pending'});
 const N=model({state:'queued',attempts:0,nextAttemptAt:new Date()},['dedupeKey']);
 const notifications=load('services/ownerNotifications.js',{'../models/OwnerNotification':N,'./emailService':{sendEmail:sender}});
 const notices=load('services/supportNotices.js',{'../models/SupportConversation':C,'../models/SupportMessage':M,'./ownerNotifications':notifications});
 return {C,M,N,notifications,notices};
}

test('all six service categories have complete deployable default content',()=>{
 assert.deepEqual(services.catalog.map(s=>s.title).sort(),['App Development','Website Development','Social Media Marketing','UI/UX Design','Video Editing','SEO / GEO'].sort());
 for(const s of services.catalog){assert.ok(s.fullDescription.length>100);for(const k of ['keyFeatures','process','technologies','deliverables'])assert.ok(s[k].length>=4,`${s.title} ${k}`);assert.equal(s.faq.length,5);assert.match(s.timelineNote,/illustrative|estimate|not|planning/i);assert.ok(s.timeline.length>90);}
});
test('public service defaults do not write or reset admin-authored values and respect unpublish',()=>{
 const authored={_id:'123',slug:'web-development',fullDescription:'Custom published overview',faq:[{question:'Custom?',answer:'Custom answer'}],sections:[{title:'Custom section'}]};
 const rows=services.publicServices([authored,{slug:'mobile-app-development',isActive:false}]);assert.equal(rows.length,5);const web=rows.find(x=>x.key==='website');assert.equal(web._id,'123');assert.equal(web.fullDescription,authored.fullDescription);assert.deepEqual(web.faq,authored.faq);assert.deepEqual(web.sections,authored.sections);assert.equal(authored.title,undefined);
});
test('legacy service aliases resolve while all six new detail slugs exist',()=>{
 assert.equal(services.definition('wordpress-development').key,'website');assert.equal(services.definition('software-development').key,'website');assert.equal(services.definition('app-development').key,'app');
 for(const s of services.catalog)assert.equal(services.definition(s.slug).key,s.key);
 assert.equal(services.definition('unknown-service'),undefined);
});
test('live public service API supplies six complete entries on an empty database, unknown routes stay 404',async t=>{
 const express=require('express'),M=model();const app=express();const router=load('routes/serviceRoutes.js',{'../models/Service':M,'../middleware/auth':(_q,r)=>r.sendStatus(401)});app.use('/api/services',router);
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});const base=`http://127.0.0.1:${server.address().port}/api/services`;
 const list=await (await fetch(base)).json();assert.equal(list.data.length,6);
 for(const s of list.data){const res=await fetch(`${base}/${s.slug}`);assert.equal(res.status,200);const detail=(await res.json()).data;assert.equal(detail.faq.length,5);}
 assert.equal((await fetch(base+'/unknown')).status,404);await M.create({slug:'web-development',isActive:false});assert.equal((await fetch(base+'/web-development')).status,404);assert.equal((await fetch(base+'/wordpress-development')).status,404);
});
test('full model history retains more than 80 messages, long messages, human replies and current message once',async()=>{
 const history=Array.from({length:110},(_,i)=>({_id:String(i).padStart(4,'0'),role:i%2?'ai':'visitor',text:`Turn ${i}: ${'earlier context '.repeat(i===0?70:1)}`,createdAt:new Date(1000+i)}));
 history.push({_id:'0110',role:'human',text:'Use a blog with a booking form.',createdAt:new Date(1200)});
 const question='Compare WordPress and Next.js for that blog.';history.push({_id:'0111',role:'visitor',text:question,createdAt:new Date(1300)});
 const selected=historyForTurn(history,history.at(-1));assert.equal(selected.length,112);
 let body;const result=await ai.replyFromOllama(question,selected,[{title:'Website',text:'Use WordPress or Next.js depending on scope.'}],'website',async(_u,o)=>{body=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:'WordPress is a practical starting point for your blog. Next.js suits custom workflows.'}})};});
 assert.equal(result.mode,'ollama-rag');assert.equal(body.messages.length,113);assert.ok(body.messages[1].content.length>500);assert.match(body.messages.at(-2).content,/Human agent.*blog/);assert.equal(body.messages.filter(m=>m.role==='user'&&m.content===question).length,1);assert.ok(body.options.num_ctx>=2048);assert.ok(body.options.num_predict>=420);
});
test('Claude receives the same complete visible history, rather than a last-ten-message window',async t=>{
 const old=process.env.ANTHROPIC_API_KEY;process.env.ANTHROPIC_API_KEY='unit-test-not-a-real-secret';t.after(()=>{if(old===undefined)delete process.env.ANTHROPIC_API_KEY;else process.env.ANTHROPIC_API_KEY=old;});
 const {replyFromClaude}=require('../services/claudeSupport');const history=Array.from({length:35},(_,i)=>({role:i%2?'human':'visitor',text:`Saved turn ${i}`}));let request;
 await replyFromClaude('What should we choose?',history,async(_u,o)=>{request=JSON.parse(o.body);return {ok:true,json:async()=>({content:[{type:'text',text:'Choose based on the agreed scope.'}]})};},{matches:[{title:'Services',text:'Six services.'}],system:'Use all previous messages.'});
 assert.equal(request.messages.length,36);assert.equal(request.messages[0].content,'Saved turn 0');assert.match(request.messages[1].content,/Human agent/);
});
test('oversized history is never silently sliced to fit model context',()=>{
 const msgs=modelMessages('latest',[{role:'visitor',text:'x'.repeat(150000)}]);assert.equal(msgs[0].content.length,150000);assert.throws(()=>ai.contextForMessages(msgs,ai.ollamaConfig()),e=>e.code==='FULL_HISTORY_TOO_LARGE');
});
test('system prompt includes six mini-guides, planning assumptions, exact-question rule and in-chat handoff',()=>{
 const prompt=ai.buildSupportPrompt('Compare website options',[], 'website','en');for(const s of services.catalog)assert.ok(prompt.includes(s.title));assert.match(prompt,/WordPress/);assert.match(prompt,/Next.js/);assert.match(prompt,/planning ranges, not guaranteed/);assert.match(prompt,/Answer exactly what the user asked/);assert.match(prompt,/INSIDE THIS CHAT/);assert.match(prompt,/never invent numbers/);
});
test('website comparison adapts to blog versus custom application rather than giving a universal recommendation',()=>{
 const blog=guide.fallback('Which is best, WordPress, React or Next.js?',[{role:'visitor',text:'A blog and simple business site'}]);
 const app=guide.fallback('Which is best, WordPress, React or Next.js?',[{role:'visitor',text:'A custom dashboard with different roles'}]);
 assert.match(blog,/editing is easy/);assert.match(blog,/plugins need updates/);assert.match(blog,/start with WordPress/);assert.match(app,/start with Next.js/);assert.notEqual(blog,app);
});
test('six service fallbacks cover process, deliverables, tools, planning timelines and cautious pricing',()=>{
 for(const s of services.catalog){const h=[{role:'visitor',text:`I need ${s.title}`}];
  assert.match(guide.fallback('What is the process?',h),/1\./);assert.match(guide.fallback('What deliverables are included?',h),/Handover/);
  assert.ok(guide.fallback('Which technologies or tools?',h).includes(s.technologies[0]));
  assert.match(guide.fallback('What is the timeline?',h),/planning|not promised/);
  assert.doesNotMatch(guide.fallback('What is the price?',h),/[$£€]\s*\d|\bUSD\s*\d|unlimited/);
 }
});
test('model-generated WhatsApp handoff is rejected and fallback never exposes wa.me links',()=>{
 assert.equal(ai.unsafeGeneratedText('Continue on WhatsApp at https://wa.me/923114909975',[]),true);
 const safe=guide.keepInChat('Contact us on WhatsApp https://wa.me/923114909975');assert.doesNotMatch(safe,/WhatsApp|wa\.me/);
});
test('saving contact details alone does NOT queue an email; first visitor message does',async()=>{
 const f=notificationsFixture();const c=await f.C.create({contactNoticePending:true,email:'visitor@example.test',phone:'+923111111111'});await f.notices.processSupportNotices();assert.equal(f.N.rows.length,0);
 await f.M.create({conversation:c._id,role:'visitor',text:'My first message',createdAt:new Date('2026-11-06T10:00:00Z')});await f.notices.processSupportNotices();assert.equal(f.N.rows.length,1);assert.equal(f.N.rows[0].channel,'email');assert.equal(f.N.rows[0].event,'New chat started on website');assert.equal(f.N.rows[0].detail.sessionId,c._id);assert.equal(f.N.rows[0].detail.firstMessage,'My first message');assert.equal(f.N.rows[0].detail.timestamp,'2026-11-06T10:00:00.000Z');
});
test('duplicate jobs, later messages, human requests and contact messages never create a second session email',async()=>{
 let sends=0;const f=notificationsFixture(async()=>{sends++;return{id:'test-delivered'};});const c=await f.C.create({email:'v@example.test',phone:'+923111111111'});
 await f.M.create({conversation:c._id,role:'visitor',text:'First message',createdAt:new Date(1000)});
 await Promise.all([f.notices.postNotifications(c),f.notices.postNotifications(c),f.notices.postNotifications(c)]);assert.equal(f.N.rows.length,1);
 await f.notices.processSupportNotices();await f.notifications.processNotifications();assert.equal(sends,1);
 for(const text of ['I need a human','Use v@example.test','Another question'])await f.M.create({conversation:c._id,role:'visitor',text});
 await f.notices.processSupportNotices();await f.notifications.processNotifications();assert.equal(f.N.rows.length,1);assert.equal(sends,1);assert.equal(f.N.rows[0].detail.firstMessage,'First message');
});
test('distinct sessions each send one email to the requested owner, with escaped full first message',async()=>{
 const captured=[];const f=notificationsFixture(async mail=>{captured.push(mail);return{id:'test'};});
 for(let n=0;n<2;n++){const c=await f.C.create({email:'visitor@example.test',name:'<script>user</script>',phone:'03111111111'});await f.M.create({conversation:c._id,role:'visitor',text:'<script>alert(1)</script> '+ 'a'.repeat(1500)});}
 await f.notices.processSupportNotices();await f.notifications.processNotifications();assert.equal(captured.length,2);
 for(const mail of captured){assert.equal(mail.to,'coffeecodehub@gmail.com');assert.equal(mail.subject,'New chat started on website');assert.match(mail.text,/Session ID:/);assert.match(mail.text,/Timestamp:/);assert.match(mail.text,/a{1500}/);assert.doesNotMatch(mail.html,/<script>/);assert.match(mail.html,/&lt;script&gt;/);}
});
test('email failure is caught, logged and queued without breaking or losing chat',async()=>{
 const f=notificationsFixture(async()=>{throw new Error('SMTP offline fixture');});const c=await f.C.create({email:'v@example.test'});await f.M.create({conversation:c._id,role:'visitor',text:'Keep this chat saved'});
 await f.notices.processSupportNotices();await assert.doesNotReject(f.notifications.processNotifications());assert.equal(f.M.rows[0].text,'Keep this chat saved');assert.equal(f.N.rows[0].state,'queued');assert.match(f.N.rows[0].lastError,/SMTP offline/);assert.equal(f.N.rows[0].attempts,1);
});
test('existing normal site contact info and WhatsApp form notifications are not removed',()=>{
 const src=fs.readFileSync(path.join(root,'backend/services/ownerNotifications.js'),'utf8');assert.match(src,/sendWhatsAppAlert/);assert.match(src,/function channels\(\)\{return \['email','whatsapp'\]/);
 const normal=fs.readFileSync(path.join(root,'frontend/src/Contact.jsx'),'utf8');assert.match(normal,/whatsapp|WhatsApp/);
});

test('real Nodemailer SMTP transport sends the first-message owner email to a local capture server',async t=>{
 const captures=[];const sockets=new Set();
 const server=net.createServer(socket=>{
  sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.write('220 capture.test ESMTP\r\n');
  let pending='',inData=false,data=[];
  socket.on('data',chunk=>{pending+=chunk.toString();let cut;while((cut=pending.indexOf('\r\n'))>=0){const line=pending.slice(0,cut);pending=pending.slice(cut+2);
   if(inData){if(line==='.') {captures.push(data.join('\r\n'));inData=false;data=[];socket.write('250 message captured\r\n');}else data.push(line);continue;}
   if(/^EHLO|^HELO/.test(line))socket.write('250-capture.test\r\n250 AUTH PLAIN\r\n');
   else if(/^AUTH/.test(line))socket.write('235 authenticated\r\n');
   else if(/^DATA/.test(line)){inData=true;socket.write('354 end with dot\r\n');}
   else if(/^QUIT/.test(line)){socket.end('221 bye\r\n');}
   else socket.write('250 OK\r\n');
  }});
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const changes={RESEND_API_KEY:'',SMTP_HOST:'127.0.0.1',SMTP_PORT:String(server.address().port),SMTP_SECURE:'false',SMTP_USER:'local-test-user',SMTP_PASS:'local-test-password',EMAIL_FROM:'CoffeeCODEHub <sender@example.test>',CHAT_NOTIFY_EMAIL:'coffeecodehub@gmail.com'};
 const before=Object.fromEntries(Object.keys(changes).map(k=>[k,process.env[k]]));Object.assign(process.env,changes);
 t.after(()=>{for(const [k,v]of Object.entries(before)){if(v===undefined)delete process.env[k];else process.env[k]=v;}for(const s of sockets)s.destroy();server.close();});
 const notification=load('services/ownerNotifications.js',{'../models/OwnerNotification':model()});
 await notification.sendEmailAlert({event:'New chat started on website',detail:{sessionId:'smtp-test-session',firstMessage:'I need a website with booking.',timestamp:'2026-11-06T12:00:00.000Z',pageUrl:'https://example.test/services'},adminUrl:'https://example.test/admin'});
 assert.equal(captures.length,1);assert.match(captures[0],/To: coffeecodehub@gmail.com/);assert.match(captures[0],/Subject: New chat started on website/);assert.match(captures[0],/smtp-test-session/);assert.match(captures[0],/I need a website with booking/);assert.match(captures[0],/2026-11-06T12:00:00/);
});
