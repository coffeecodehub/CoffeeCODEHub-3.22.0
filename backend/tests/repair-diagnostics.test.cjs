'use strict';const test=require('node:test'),assert=require('node:assert/strict');
const {redact,errorExcerpt}=require('../../scripts/release-diagnostics.cjs');
test('diagnostic redacts provided values, bearer and URI credentials',()=>{const s=redact('secret=long-secret-123 Bearer abcdef123456789 mongodb://user:pass@host/db',['long-secret-123']);assert.ok(!s.includes('long-secret-123'));assert.ok(!s.includes('abcdef123456789'));assert.ok(!s.includes('user:pass'));assert.ok(s.includes('host/db'));});
test('actual compile error appears even before a long footer',()=>{const log='intro\nError: Module not found X\n'+Array(200).fill('filler').join('\n');assert.match(errorExcerpt(log),/Module not found X/);});
test('summary without real error does not invent a reason',()=>{const s=errorExcerpt('build: FAIL — see release-checks/build.log');assert.match(s,/build: FAIL/);assert.doesNotMatch(s,/Suspense|dependency|Node version/);});
