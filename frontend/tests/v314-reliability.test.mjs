import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {STOCK_MEDIA,serviceMediaFor,stockAssetForUrl} from '../src/lib/stock-media.mjs';
const root=path.resolve(import.meta.dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('eleven locally bundled service clips have distinct content and checked manifests',()=>{
 const manifest=JSON.parse(read('public/assets/videos/manifest-v314.json')).assets;const hashes=[];
 for(const [key,asset] of Object.entries(STOCK_MEDIA)){const b=fs.readFileSync(path.join(root,'public',asset.localUrl.split('?')[0]));const hash=crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash,manifest[key].sha256);assert.ok(b.length<5*1024*1024);hashes.push(hash);}
 assert.equal(new Set(hashes).size,11);
});
test('six-service mapping points to requested local media',()=>{
 for(const [title,key]of [['Website development','website'],['App Development','app'],['UI/UX Design','uiux'],['SEO / GEO','seo'],['Video editing & reels','editing'],['Social media marketing','social']])assert.equal(serviceMediaFor({title}).key,key);
 assert.equal(stockAssetForUrl('/assets/videos/web.mp4').localUrl,STOCK_MEDIA.web.localUrl);
});
test('chat sends idempotency reference and does not wait for model generation',()=>{
 const s=read('src/components/SupportChatPanel.jsx');assert.match(s,/clientMessageId/);assert.match(s,/r.pending/);assert.match(s,/recovered\?\.messages/);assert.ok(!s.includes('22000'));assert.match(s,/Website information/);
});
test('visitor transcript has no per-turn delivery announcements',()=>{
 const panel=read('src/components/SupportChatPanel.jsx');
 assert.doesNotMatch(panel,/Saving your message|Your message is sav(?:ed|ing)|Sending your message|Checking website information/i);
 assert.match(panel,/role="log"/);
 assert.match(panel,/pending\?\.phase==='generating'/);
});
test('registration separates autofill contact fields from the submitted spam-trap value',()=>{
 const panel=read('src/components/SupportChatPanel.jsx');
 assert.match(panel,/email:fields\.get\('email'\)/);
 const trap=panel.match(/website:fields\.get\('([^']+)'\)/);
 assert.ok(trap);
 const input=panel.match(/<div hidden inert>\s*(<input[^>]+>)/)?.[1];
 assert.ok(input?.includes('name="'+trap[1]+'"'));
 assert.ok(input.includes('readOnly'));
});
test('SSE reconnects and uses header tokens rather than URL tokens',()=>{
 const s=read('src/lib/support-events.js');assert.match(s,/while/);assert.match(s,/headers/);assert.ok(!s.includes('?token='));
});
test('fresh service detail props update the existing mounted component',()=>{assert.match(read('src/ServiceDetail.jsx'),/setS\(completeService\(initialService\)\)/);assert.match(read('src/Services.jsx'),/setServices\(initialServices\)/);});
