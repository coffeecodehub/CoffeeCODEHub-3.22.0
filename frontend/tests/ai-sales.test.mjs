
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SALES_TABS,rowsFrom,textOf,describeRow,jsonText} from '../src/lib/sales-view.mjs';
test('sales view: direct lists and known response wrappers',()=>{
 for(const payload of [[{id:1}],{prospects:[{id:1}]},{items:[{id:1}]},{data:{prospects:[{id:1}]}}])assert.equal(rowsFrom(payload,'prospects').rows[0].id,1);
});
test('sales view: empty known array is genuinely empty',()=>{const r=rowsFrom({companies:[]},'companies');assert.equal(r.recognized,true);assert.equal(r.loaded,0);});
test('sales view: unknown object is not falsely reported as empty list',()=>assert.equal(rowsFrom({unexpected:'shape'},'outbox').recognized,false));
test('sales view: loaded response count is distinct from upstream total',()=>{const r=rowsFrom({total:9000,items:[{}]},'prospects');assert.equal(r.loaded,1);});
test('sales view: bounded table size marked explicitly',()=>{const r=rowsFrom(Array.from({length:250},(_,id)=>({id})),'companies');assert.equal(r.rows.length,200);assert.equal(r.loaded,250);assert.equal(r.limited,true);});
test('sales view: missing status remains unknown, not verified',()=>assert.equal(describeRow({name:'Fictional test'}).state,'Not provided'));
test('sales view: contact id never substituted for company id',()=>assert.equal(describeRow({id:'contact-7'}).companyId,''));
test('sales view: explicit company id used',()=>assert.equal(describeRow({id:'contact-7',company_id:'company-3'}).companyId,'company-3'));
test('sales view: scalar formatting preserves false and zero',()=>{assert.equal(textOf(false),'false');assert.equal(textOf(0),'0');});
test('sales view: raw records are serialized as data, not HTML',()=>assert.match(jsonText({body:'<script>alert(1)</script>'}),/<script>/));
test('sales view: expected read-only tabs',()=>assert.deepEqual(SALES_TABS.map(t=>t.key),['today','companies','prospects','outbox','conversations','sending','setup']));
test('sales UI source: no dangerouslySetInnerHTML, no credential field, no background interval',()=>{
 const s=fs.readFileSync(new URL('../src/features/admin/SellbirdReview.jsx',import.meta.url),'utf8');assert.equal(s.includes('dangerouslySetInnerHTML'),false);assert.equal(s.includes('setInterval'),false);assert.equal(s.includes('type="password"'),false);
});
test('sales UI source: explicit pause confirmation and no sending endpoint',()=>{
 const s=fs.readFileSync(new URL('../src/features/admin/SellbirdReview.jsx',import.meta.url),'utf8');assert.ok(s.includes('confirm:true'));assert.equal(/\/sales\/(send|approve|resume)/.test(s),false);
});
test('sales UI wiring: sidebar, section and lazy module registered',()=>{
 const admin=fs.readFileSync(new URL('../src/features/admin/Admin.jsx',import.meta.url),'utf8');const shell=fs.readFileSync(new URL('../src/features/admin/AdminWorkspace.jsx',import.meta.url),'utf8');assert.ok(admin.includes("'AI Sales': <AISalesManager/>"));assert.ok(admin.includes("import('./AISalesManager')"));assert.ok(shell.includes("name:'AI Sales'"));
});
