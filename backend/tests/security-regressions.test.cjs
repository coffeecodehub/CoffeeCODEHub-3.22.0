const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('public settings do not expose certificate signatures or stamp settings',()=>{
  const s=read('routes/settingsRoutes.js');
  assert.match(s,/r\.get\('\/admin',auth/);
  assert.match(s,/delete data\.certificateSettings/);
});

test('application access token is accepted only from the private request header',()=>{
  const s=read('routes/applicationRoutes.js');
  assert.match(s,/x-application-token/);
  assert.ok(!s.includes('req.query.token'));
  assert.ok(!s.includes('req.body?.token'));
});

test('public lead intake has dedicated throttling and bounded validated input',()=>{
  const routes=read('routes/leadRoutes.js');
  const controller=read('controllers/leadController.js');
  assert.match(routes,/createLimit/);
  assert.match(routes,/r\.post\('\/',createLimit,c\.create\)/);
  assert.match(controller,/validEmail\(email\)/);
  assert.match(controller,/projectScopeDetails=text\(body\.projectScopeDetails,5000\)/);
  assert.match(controller,/Object\.entries\(rawForm\)\.slice\(0,30\)/);
});
