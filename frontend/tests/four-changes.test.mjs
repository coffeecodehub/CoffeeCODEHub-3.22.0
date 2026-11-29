import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {serviceMediaFor} from '../src/lib/stock-media.mjs';
const root=path.resolve(import.meta.dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const catalog=JSON.parse(read('src/lib/service-catalog.json'));
test('frontend service content exactly matches the backend knowledge catalog',()=>{
 assert.deepEqual(catalog,JSON.parse(read('../knowledge/services.json')));
 assert.equal(catalog.length,6);
 for(const service of catalog){assert.ok(service.fullDescription.length>100);assert.equal(service.faq.length,5);assert.ok(service.process.length>=4);assert.ok(service.timelineNote);}
});
test('all six service videos and posters are local, nonempty, distinct media files under 5 MB',()=>{
 const hashes=new Set();
 for(const service of catalog){const media=serviceMediaFor(service);assert.match(media.localUrl,/^\/assets\/videos\/requested\//);assert.ok(!media.remoteUrl||media.remoteUrl===media.localUrl);
  const video=fs.readFileSync(path.join(root,'public',media.localUrl.split('?')[0]));assert.equal(video.toString('ascii',4,8),'ftyp');assert.ok(video.length>20000&&video.length<5_000_000);hashes.add(crypto.createHash('sha256').update(video).digest('hex'));
  const poster=fs.readFileSync(path.join(root,'public',media.poster.split('?')[0]));assert.ok(poster.length>2000);
 }
 assert.equal(hashes.size,6);
});
test('Portal is filtered from both menus, including saved CMS navigation',()=>{
 const nav=read('src/Navbar.jsx');assert.match(nav,/\/application/);assert.match(nav,/portal/i);assert.equal((nav.match(/links\.map/g)||[]).length,2);
 assert.doesNotMatch(nav,/label:'Portal',path:'\/application'/);
 assert.ok(fs.existsSync(path.join(root,'app/application/page.jsx')),'The portal route itself must remain');
});
test('the home hero keeps the custom looping background and fits the foreground on narrow screens',()=>{
 const source=read('src/Home.jsx');const hero=source.slice(source.indexOf('<section'),source.indexOf('</section>'));
 assert.match(hero,/<HeroBackground[^>]*home\.hero\?\.backgroundVideo/);
 assert.match(hero,/scoped\.productStage/);
 assert.match(hero,/heroImage\(home\.hero\?\.image/);
 assert.doesNotMatch(hero,/BackButton/);
 const css=read('src/styles/requested-changes.module.css');
 assert.match(css,/\.heroInner\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.23fr\) minmax\(0,\s*1fr\)/);
 assert.match(css,/@media \(max-width: 1023px\)\s*\{\s*\.heroInner\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
});
test('service icons have larger scoped sizing without global stylesheet changes',()=>{
 const css=read('src/styles/requested-changes.module.css');assert.match(css,/width:90px; height:90px/);assert.match(css,/width:42px; height:42px/);assert.match(css,/linear-gradient/);assert.match(css,/service-card-video/);
 assert.match(read('src/Services.jsx'),/scoped\.serviceIcon/);
});
test('service detail page retains existing rendering and adds complete catalog sections',()=>{
 const page=read('src/ServiceDetail.jsx');for(const term of ['completeService','timeline','deliverables','technologies','faq','process'])assert.ok(page.includes(term),term);
 assert.match(page,/\/contact/);
 const route=read('app/(public)/services/[slug]/page.jsx');assert.match(route,/serviceDefinition/);assert.match(route,/notFound/);
});
test('decorative videos have no source anchors, controls, or download menu and retry on interaction',()=>{
 const source=read('src/components/LoopVideo.jsx');assert.match(source,/muted loop playsInline/);assert.match(source,/controlsList="nodownload/);assert.match(source,/aria-hidden="true"/);assert.match(source,/onContextMenu=/);assert.match(source,/IntersectionObserver/);assert.match(source,/pointerdown/);assert.doesNotMatch(source,/<a\b|<button\b|controls=\{true\}/);
});
test('active and legacy chat components have no WhatsApp click-through',()=>{
 for(const file of ['src/components/SupportChatPanel.jsx','src/components/ProjectAssistant.jsx']){const source=read(file);assert.doesNotMatch(source,/wa\.me|api\.whatsapp|window\.open|Continue on WhatsApp/i);}
 assert.match(read('src/components/ProjectAssistant.jsx'),/SupportChatPanel/);
 assert.match(read('src/Contact.jsx'),/whatsapp|WhatsApp/);
});
test('notification credentials remain server-side and intended recipient is documented',()=>{
 const env=read('../backend/.env.example');assert.match(env,/CHAT_NOTIFY_EMAIL=coffeecodehub@gmail\.com/);assert.match(env,/SMTP_PASS/);
 for(const file of ['src/components/SupportChatPanel.jsx','src/components/ProjectAssistant.jsx'])assert.doesNotMatch(read(file),/SMTP_PASS|RESEND_API_KEY/);
});
