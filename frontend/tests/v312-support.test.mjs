import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';
import {STOCK_MEDIA} from '../src/lib/stock-media.mjs';
const root=path.resolve(import.meta.dirname,'..');const read=x=>fs.readFileSync(path.join(root,x),'utf8');
test('all default videos are local H264 MP4 with posters and under 5 MB',()=>{
 for(const asset of Object.values(STOCK_MEDIA)){
  assert.match(asset.remoteUrl,/^\/assets\/videos\/[a-z]+\.mp4\?v=314$/);
  assert.match(asset.poster,/^\/assets\/videos\/[a-z]+\.jpg\?v=314$/);
  const data=fs.readFileSync(path.join(root,'public',asset.remoteUrl.split('?')[0]));
  assert.ok(data.length>1000 && data.length<5*1024*1024);
  assert.equal(data.toString('latin1',4,8),'ftyp');
  assert.ok(fs.existsSync(path.join(root,'public',asset.poster.split('?')[0])));
 }
});
test('decorative LoopVideo autoplays muted, loops, uses observer, and has no visible controls',()=>{
 const source=read('src/components/LoopVideo.jsx');
 for(const token of ['autoPlay muted loop playsInline','preload="auto"','IntersectionObserver','video.play()','aria-hidden="true"'])assert.ok(source.includes(token));
 assert.ok(!source.includes('controls='));
 assert.match(read('app/refinements.css'),/\.loop-video-shell video\{pointer-events:none/);
});
test('public About has no iframe embeds/source links and shows local video cards',()=>{
 const source=read('src/components/MediaShowcase.jsx');
 assert.ok(!source.includes('<iframe'));assert.ok(!source.includes('sourceUrl'));assert.match(source,/type!=='embed'/);
 assert.match(read('src/lib/about-content.js'),/assets\/videos/);
});
test('support widget and admin controls are wired into the existing site, no UI redesign',()=>{
 assert.match(read('src/components/AssistantLauncher.jsx'),/SupportChatPanel/);
 assert.match(read('src/features/admin/Admin.jsx'),/SupportInboxManager/);
 assert.match(read('src/features/admin/AdminWorkspace.jsx'),/name:'Support'/);
 assert.match(read('src/components/SupportChatPanel.jsx'),/X-Support-Token/);
 assert.match(read('src/features/admin/SupportInboxManager.jsx'),/Human Agent Available/);
});
test('site security and SEO basics remain available',()=>{
 assert.ok(fs.existsSync(path.join(root,'app/sitemap.xml/route.js')));
 assert.ok(fs.existsSync(path.join(root,'app/robots.txt/route.js')));
 assert.match(read('next.config.mjs'),/X-Content-Type-Options/);
});
