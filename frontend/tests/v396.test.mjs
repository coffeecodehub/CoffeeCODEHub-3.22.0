import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root=path.resolve(import.meta.dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,p))).digest('hex');

test('certificate admin loads private settings and exposes a template preview action',()=>{
 const s=read('src/features/admin/CertificateManager.jsx');
 assert.match(s,/api\('\/settings\/admin'\)/);
 assert.match(s,/Preview template/);
 assert.match(s,/\/certificates\/template-preview/);
});

test('supplied certificate PNG is the immutable base used by frontend preview',()=>{
 assert.equal(hash('public/certificate-reference-clean.png'),'c7822901daa1534a5002b65efcfaf3f8feb1bec4aa8d57a62eed07e166c26b03');
});
