import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {STOCK_MEDIA,serviceMediaFor} from '../src/lib/stock-media.mjs';
const root=path.resolve(import.meta.dirname,'..');
const player=fs.readFileSync(path.join(root,'src/components/LoopVideo.jsx'),'utf8');
test('decorative video has no Play/Retry button, link or motion-warning overlay',()=>{
 assert.doesNotMatch(player,/<button|<a\s|loop-video-fallback|Motion is disabled by/);
 assert.match(player,/autoPlay muted loop playsInline/);assert.match(player,/preload="auto"/);assert.match(player,/aria-hidden="true"/);
 assert.doesNotMatch(player,/autoPlay=\{!reduced\}|setReduced|matchMedia\?\.\(/);
});
test('actual media is silent, visible-gated, resumed on interaction and freed on unmount',()=>{
 for(const term of ['video.muted=true','video.defaultMuted=true','IntersectionObserver','visibilitychange','pointerdown','keydown','video.play()','video?.pause()','clearInterval','epoch.current'])assert.ok(player.includes(term),term);
});
test('every service media entry is a bundled local MP4 with a poster',()=>{
 assert.equal(Object.keys(STOCK_MEDIA).length,11);
 for(const asset of Object.values(STOCK_MEDIA)){
  assert.match(asset.localUrl,/^\/assets\/videos\/[^/]+\.mp4/);assert.match(asset.poster,/^\/assets\/videos\/[^/]+\.jpg/);
  for(const url of [asset.localUrl,asset.poster])assert.ok(fs.statSync(path.join(root,'public',url.split('?')[0])).size>1000,url);
 }
});
test('service title mapping chooses related footage rather than the generic icon',()=>{
 const cases=[['Web Development','website'],['Web Design','website'],['Software Development','website'],['Mobile App Development','app'],['UI/UX Design','uiux'],['WordPress Development','website'],['E-commerce Development','website'],['Social Media Marketing','social'],['SEO / GEO','seo'],['Video Editing','editing']];
 for(const [title,key] of cases)assert.equal(serviceMediaFor({title,iconIdentifier:'FiPenTool'}).key,key,title);
});
test('missing source keeps a local poster and retries are bounded, not an infinite download loop',()=>{
 assert.match(player,/reloads.current>=2/);assert.match(player,/retryAt.current/);assert.match(player,/poster=\{/);assert.match(player,/dataset.playback='poster'/);
});
