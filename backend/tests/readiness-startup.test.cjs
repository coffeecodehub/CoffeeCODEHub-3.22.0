'use strict';
// A fresh downloaded source package has no installed dependencies. Its diagnostic
// must still be useful, fail closed, and avoid printing credentials or raw stacks.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const Module=require('node:module');
const {spawnSync}=require('node:child_process');
const backend=path.resolve(__dirname,'..');
const privateValues=[
 'mongodb://privateUser:privatePassword@private-host.invalid/privateDatabase',
 'GOCSPX-private-fixture-secret',
 'do-not-print-private-api-token'
];
function assertSafe(report){
 const json=JSON.stringify(report);
 for(const value of privateValues)assert.equal(json.includes(value),false,'A readiness diagnostic must not echo private error data.');
 assert.equal(report.readyForSelectedTarget,false);
 assert.equal(report.exitCode,1);
 assert.equal(report.externalMessagesSent,0);
 assert.equal(report.calendarEventsCreated,0);
 assert.equal(report.liveProviderVerified,false);
}
function missingDependency(report,name,stage){
 assertSafe(report);
 assert.equal(report.errorCode,'DEPENDENCIES_MISSING');
 assert.equal(report.stage,stage);
 assert.ok(report.requiredFailures.includes('dependency.'+name));
 const check=report.checks.find(x=>x.id==='dependency.'+name);
 assert.equal(check?.required,true);assert.equal(check?.status,'fail');
 assert.equal(report.databaseVerified,false);
}
function freshSource(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"cch readiness space and apostrophe's "));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 for(const file of ['scripts/sales-agent-preflight.js','services/deploymentReadiness.js','services/autopilot/google.js','services/autopilot/crypto.js','services/autopilot/policy.js']){
  const destination=path.join(root,'backend',file);fs.mkdirSync(path.dirname(destination),{recursive:true});fs.copyFileSync(path.join(backend,file),destination);
 }
 fs.writeFileSync(path.join(root,'backend/.env'),'\ufeffMONGO_URI='+privateValues[0]+'\r\nCCH_GOOGLE_CLIENT_SECRET='+privateValues[1]+'\r\n');
 assert.equal(fs.existsSync(path.join(root,'backend/node_modules')),false);
 return root;
}
for(const cwdMode of ['root','backend'])for(const target of ['website','sales']){
 test(`fresh source reports missing dotenv from ${cwdMode} cwd for ${target}`,t=>{
  const root=freshSource(t),cwd=cwdMode==='root'?root:path.join(root,'backend');
  const args=[path.join(root,'backend/scripts/sales-agent-preflight.js'),'--target='+target,...(target==='sales'?['--config-only']:[])];
  const env={...process.env};delete env.NODE_PATH;delete env.NODE_OPTIONS;
  const child=spawnSync(process.execPath,args,{cwd,env,encoding:'utf8',timeout:15000});
  assert.equal(child.error,undefined);assert.equal(child.status,1);assert.equal(child.stderr,'');
  const report=JSON.parse(child.stdout);
  missingDependency(report,'dotenv','backend.environment');
  assert.equal(report.selectedTarget,target);
  assert.equal(report.configOnly,target==='sales');
  assert.equal(child.stdout.includes(root),false,'Do not emit an absolute stack path.');
  assert.doesNotMatch(child.stdout,/Require stack|\bat Object\.|\bat Module\./);
 });
}

test('startupFailed classifies missing dotenv without disclosing the raw exception',()=>{
 const {startupFailed}=require('../services/deploymentReadiness');
 const error=Object.assign(new Error('Cannot find module dotenv: '+privateValues.join(' ')),{code:'MODULE_NOT_FOUND'});
 error.stack='Private fixture stack '+privateValues.join(' ');
 const report=startupFailed(error,{target:'website',configOnly:false,stage:'backend.environment'});
 missingDependency(report,'dotenv','backend.environment');
});

test('unexpected startup exceptions have a stable safe code and fail-closed report',()=>{
 const {startupFailed}=require('../services/deploymentReadiness');
 const error=Object.assign(new Error(privateValues.join(' ')),{name:privateValues[1],code:privateValues[2]});
 error.stack=privateValues[0];
 const report=startupFailed(error,{target:'sales',configOnly:true,stage:'runtime.inspect'});
 assertSafe(report);assert.equal(report.errorCode,'UNEXPECTED_READINESS_ERROR');
 assert.ok(report.requiredFailures.includes('readiness.startup'));
 assert.equal(report.checks.find(x=>x.id==='readiness.startup')?.status,'fail');
});

test('missing mongoose is identified as a dependency instead of a database credentials failure',async()=>{
 const filename=path.join(backend,'scripts/sales-agent-preflight.js');
 const mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));
 const realRequire=mod.require.bind(mod);
 mod.require=name=>{
  if(name==='mongoose')throw Object.assign(new Error("Cannot find module 'mongoose': "+privateValues.join(' ')),{code:'MODULE_NOT_FOUND'});
  return realRequire(name);
 };
 mod._compile(fs.readFileSync(filename,'utf8'),filename);
 const env={MONGO_URI:'mongodb://127.0.0.1:27017/startup_fixture',CCH_AUTOPILOT_MODE:'simulation',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true',CCH_AUTOPILOT_WORKER:'off'};
 const report=await mod.exports.run({env,nodeVersion:'24.22.3',target:'sales'});
 missingDependency(report,'mongoose','database.connect');
 assert.equal(report.checks.some(x=>x.id==='database.connection'),false);
});

test('injected database connection failure remains a safe database diagnostic',async()=>{
 const {run}=require('../scripts/sales-agent-preflight');
 const env={MONGO_URI:'mongodb://127.0.0.1:27017/startup_fixture',CCH_AUTOPILOT_MODE:'simulation',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true',CCH_AUTOPILOT_WORKER:'off'};
 const report=await run({env,nodeVersion:'24.22.3',target:'sales',connect:async()=>{throw Object.assign(new Error('Server selection timeout '+privateValues.join(' ')),{name:'MongoServerSelectionError'});}});
 assertSafe(report);assert.notEqual(report.errorCode,'DEPENDENCIES_MISSING');
 assert.ok(report.requiredFailures.includes('database.connection'));
 assert.equal(report.checks.find(x=>x.id==='database.connection')?.status,'fail');
});
