import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('homepage alone has no back button, other page banners retain it',()=>{
 assert.ok(!read('src/Home.jsx').includes('<BackButton'));
 assert.match(read('src/components/PageBanner.jsx'),/<BackButton/);
});
test('About publicly hides source links and accepts CMS sections',()=>{
 const media=read('src/components/MediaShowcase.jsx');
 assert.ok(!media.includes('Footage source'));
 assert.ok(!media.includes('Open original post'));
 assert.match(read('src/About.jsx'),/<RichSections/);
 assert.match(read('src/features/admin/AboutMediaManager.jsx'),/<RichSectionsEditor/);
});
test('service detail pages expose additional CMS sections and category-specific copy',()=>{
 assert.match(read('src/ServiceDetail.jsx'),/defaultServiceSections/);
 assert.match(read('src/features/admin/Admin.jsx'),/<RichSectionsEditor/);
 const content=read('src/lib/service-content.js');
 for(const slug of ['web-development','software-development','mobile-app-development','ui-ux-design','ecommerce-development'])assert.ok(content.includes(slug));
});
test('public realtime changes use content events plus browser/server cache refresh',()=>{
 assert.match(read('src/components/SiteShell.jsx'),/<ContentLiveSync/);
 assert.match(read('src/components/ContentLiveSync.jsx'),/EventSource/);
 assert.match(read('src/lib/server-data.js'),/revalidate: 5/);
});
test('AI knowledge editor is reachable through admin navigation',()=>{
 assert.match(read('src/features/admin/AdminWorkspace.jsx'),/AI Knowledge/);
 assert.match(read('src/features/admin/Admin.jsx'),/AssistantKnowledgeManager/);
});
test('stock footage loads only near viewport and loops muted',()=>{
 const s=read('src/components/LoopVideo.jsx');
 assert.match(s,/IntersectionObserver/);
 assert.match(s,/muted loop playsInline/);
 assert.match(s,/resolved\?\.localUrl/);
 assert.match(s,/prefers-reduced-motion/);
});
