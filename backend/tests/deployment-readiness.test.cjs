'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const read=require('../services/deploymentReadiness');
const cli=require('../scripts/sales-agent-preflight');
const vault=require('../services/autopilot/crypto');
const {SCOPES}=require('../services/autopilot/google');
const {DEFAULTS}=require('../services/autopilot/policy');
function websiteEnv(){return {
 NODE_ENV:'production',MONGO_URI:'mongodb://127.0.0.1:27017/readiness_fixture',
 JWT_SECRET:crypto.randomBytes(32).toString('hex'),ADMIN_PASSWORD:'fixture-Unique-Long-Password!94',ADMIN_EMAIL:'owner@coffeecodehub.com',
 FRONTEND_URL:'https://www.coffeecodehub.com',SITE_URL:'https://www.coffeecodehub.com',CLIENT_URL:'https://www.coffeecodehub.com,https://coffeecodehub.com',API_PUBLIC_URL:'https://api.coffeecodehub.com',
 ALLOW_LOCAL_UPLOADS:'true',UPLOAD_DIR:'/srv/coffeecodehub/uploads',
 CCH_BACKGROUND_WORKER:'cron',OWNER_NOTIFY_WORKER:'cron',EMAIL_OUTBOX_WORKER:'cron',SUPPORT_WEBSITE_ONLY:'true',SUPPORT_AI_PROVIDER:'knowledge',
 CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true',CCH_AUTOPILOT_MODE:'simulation',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_AUTOPILOT_WORKER:'off'
};}
function liveEnv(){return {...websiteEnv(),CCH_AUTOPILOT_MODE:'live',CCH_AUTOPILOT_ALLOW_SEND:'true',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'false',CCH_AUTOPILOT_WORKER:'cron',
 CCH_AUTOPILOT_ENCRYPTION_KEY:crypto.randomBytes(32).toString('hex'),CCH_GOOGLE_CLIENT_ID:'876543210.apps.googleusercontent.com',CCH_GOOGLE_CLIENT_SECRET:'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y',
 CCH_PUBLIC_API_URL:'https://api.coffeecodehub.com',CCH_GOOGLE_REDIRECT_URI:'https://api.coffeecodehub.com/api/sales-agent/oauth/callback',EMAIL_FROM:'CoffeeCODEHub <sender@coffeecodehub.com>',RESEND_API_KEY:'re_fixture_config_only_not_a_live_key'
};}
function fakeDB(env,{missingIndex,compoundIndex,wrongKey=false,paused=false,scopeMissing=false,staleCampaign=false}={}){
 const reads=[],definitions=[...read.WEBSITE_INDEXES,...read.SALES_INDEXES],indexes={};
 for(const [name,field,sparse]of definitions){(indexes[name]??=[]).push({key:{[field]:1},unique:true,...(sparse?{sparse:true}:{})});}
 if(missingIndex)indexes[missingIndex]=[];
 if(compoundIndex)indexes[compoundIndex]=[{key:{key:1,extra:1},unique:true}];
 const account={key:'google',email:'sales@coffeecodehub.com',scopes:scopeMissing?[]:SCOPES,tokens:vault.seal({refreshToken:'private-refresh-token-fixture'},wrongKey?{...env,CCH_AUTOPILOT_ENCRYPTION_KEY:crypto.randomBytes(32).toString('hex')}:env)};
 const settings={...DEFAULTS,paused,policyConfirmed:true,approvedAt:new Date(),postalAddress:'Fixture office address for readiness test',mailboxEmail:account.email};
 const records={salesautomationaccounts:account,salesautomationsettings:settings,websiteretrievaltrainings:{key:'website',trainedAt:new Date(),fingerprint:'fixture'}};
 const db={async command(cmd){reads.push(['command',cmd]);assert.deepEqual(cmd,{ping:1});return {ok:1};},collection(name){return {
  async indexes(){reads.push(['indexes',name]);return indexes[name]||[];},
  async findOne(query){reads.push(['findOne',name,query]);return records[name]||null;},
  find(query){reads.push(['find',name,query]);return {limit(){return this;},async toArray(){return [{policyRevision:staleCampaign?99:settings.revision}];}}}
 };}};
 return {db,reads,records};
}

test('website config can pass with grounded knowledge and outbound delivery disabled',()=>{
 const env=websiteEnv(),r=read.configReport({env,target:'website',nodeVersion:'24.22.3',configOnly:true});
 assert.equal(r.configurationReady,true);assert.deepEqual(r.requiredFailures,[]);assert.equal(r.readyForSelectedTarget,false);
 assert.equal(r.checks.find(c=>c.id==='notifications.delivery').status,'warn');assert.equal(r.checks.find(c=>c.id==='worker.cron_schedule').status,'warn');
 assert.equal(r.liveProviderVerified,false);assert.equal(r.cronScheduledVerified,false);
});
test('exact origins, production flags, placeholder secrets and unsupported Node fail required checks',()=>{
 const env={...websiteEnv(),NODE_ENV:'development',JWT_SECRET:'replace-with-a-random-secret-at-least-32-characters',ADMIN_PASSWORD:'replace-with-a-unique-password',ADMIN_EMAIL:'admin@example.com',FRONTEND_URL:'https://www.coffeecodehub.com/',API_PUBLIC_URL:'https://api.coffeecodehub.com/api'};
 const r=read.configReport({env,target:'website',nodeVersion:'22.15.9'});
 for(const id of ['runtime.node','runtime.production','auth.jwt','auth.admin_password','auth.admin_email','origins.frontend','origins.api','origins.cors'])assert.ok(r.requiredFailures.includes(id),id);
 assert.equal(r.exitCode,1);assert.equal(r.configurationReady,false);
 for(const version of ['22.16.0','22.99.0','24.0.0'])assert.equal(read.nodeSupported(version),true);
 for(const version of ['20.19.0','22.15.9','23.3.0','25.0.0'])assert.equal(read.nodeSupported(version),false);
});
test('simulation requires safe locks but does not require Google, vault or a production domain',()=>{
 const env={CCH_AUTOPILOT_MODE:'simulation',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true',CCH_AUTOPILOT_WORKER:'off',MONGO_URI:'mongodb://127.0.0.1:27017/isolated'};
 const r=read.configReport({env,nodeVersion:'24.22.3'});assert.equal(r.configurationReady,true);assert.equal(r.exitCode,0);assert.equal(r.mode,'simulation');
 assert.equal(r.checks.some(c=>c.id==='sales.vault'),false);assert.equal(r.checks.find(c=>c.id==='sales.google').status,'pass');
 const unsafe=read.configReport({env:{...env,CCH_AUTOPILOT_ALLOW_SEND:'true'},nodeVersion:'24.22.3'});assert.equal(unsafe.exitCode,1);assert.ok(unsafe.requiredFailures.includes('sales.simulation_locks'));
});
test('live setup checks real-operation flags, encrypted-token config and exact callback origin',()=>{
 const good=liveEnv();assert.equal(read.configReport({env:good,nodeVersion:'24.22.3'}).configurationReady,true);
 const bad=read.configReport({env:{...good,CCH_AUTOPILOT_WORKER:'off',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_AUTOPILOT_ENCRYPTION_KEY:'not-valid',CCH_GOOGLE_REDIRECT_URI:'https://other.coffeecodehub.com/api/sales-agent/oauth/callback',CCH_PUBLIC_API_URL:'https://api.coffeecodehub.com/api'},nodeVersion:'24.22.3'});
 for(const id of ['sales.transport','sales.worker','sales.vault','sales.oauth_callback','sales.api_origin'])assert.ok(bad.requiredFailures.includes(id),id);
});
test('optional local frontend build variables must match deployment API/site exactly when present',()=>{
 const env=websiteEnv();
 const r=read.configReport({env,target:'website',frontendEnv:{NEXT_PUBLIC_API_URL:'http://localhost:5000/api',NEXT_PUBLIC_SITE_URL:env.SITE_URL},nodeVersion:'24.22.3'});
 assert.ok(r.requiredFailures.includes('origins.frontend_build'));
});
test('read-only database inspection verifies vault, account, policy, campaigns and exact indexes',async()=>{
 const env=liveEnv(),f=fakeDB(env),r=read.configReport({env,nodeVersion:'24.22.3'});
 await read.inspectDatabase(f.db,r,{env});assert.equal(r.readyForSelectedTarget,true);assert.equal(r.databaseVerified,true);assert.equal(r.liveProviderVerified,false);assert.equal(r.exitCode,0);
 assert.ok(f.reads.every(([name])=>['command','indexes','findOne','find'].includes(name)));
 const encoded=JSON.stringify(r);for(const secret of [env.JWT_SECRET,env.ADMIN_PASSWORD,env.MONGO_URI,env.CCH_GOOGLE_CLIENT_SECRET,env.CCH_AUTOPILOT_ENCRYPTION_KEY,'private-refresh-token-fixture',f.records.salesautomationaccounts.tokens])assert.equal(encoded.includes(secret),false);
});
test('invalid vault, scopes, stale campaign and compound lookalike indexes fail live readiness',async()=>{
 const env=liveEnv(),f=fakeDB(env,{wrongKey:true,scopeMissing:true,paused:true,staleCampaign:true,compoundIndex:'salesautomationmessages'}),r=read.configReport({env,nodeVersion:'24.22.3'});
 await read.inspectDatabase(f.db,r,{env});
 for(const id of ['sales.google_vault','sales.google_scopes','sales.policy','sales.campaign','index.salesautomationmessages.key'])assert.ok(r.requiredFailures.includes(id),id);
 assert.equal(r.exitCode,1);assert.equal(r.readyForSelectedTarget,false);
});
test('website target verifies its deduplication indexes without requiring a sales account',async()=>{
 const env=websiteEnv(),f=fakeDB({...env,CCH_AUTOPILOT_ENCRYPTION_KEY:crypto.randomBytes(32).toString('hex')}),r=read.configReport({env,target:'website',nodeVersion:'24.22.3'});
 await read.inspectDatabase(f.db,r,{env});assert.equal(r.readyForSelectedTarget,true);
 assert.equal(f.reads.some(x=>x[1]==='salesautomationaccounts'),false);
 assert.equal(read.exactUniqueIndex([{key:{clientKey:1},unique:true,sparse:true,partialFilterExpression:{role:'visitor'}}],'clientKey',true),false);
});
test('config-only never connects and makes the unchecked database status explicit',async()=>{
 let calls=0;const r=await cli.run({env:websiteEnv(),target:'website',nodeVersion:'24.22.3',configOnly:true,connect:async()=>{calls++;throw Error('must not connect');}});
 assert.equal(calls,0);assert.equal(r.configurationReady,true);assert.equal(r.readyForSelectedTarget,false);assert.equal(r.databaseVerified,false);assert.equal(r.exitCode,0);assert.ok(r.checks.some(c=>c.id==='database.unverified'));
});
test('database exceptions produce a nonzero result without echoing URI or provider payload',async()=>{
 const secret='mongodb://privateUser:privatePassword@db.private.invalid/database';
 const r=await cli.run({env:{...websiteEnv(),MONGO_URI:secret},target:'website',nodeVersion:'24.22.3',connect:async()=>{throw Error('Could not access '+secret);}});
 assert.equal(r.exitCode,1);assert.equal(r.readyForSelectedTarget,false);assert.doesNotMatch(JSON.stringify(r),/privateUser|privatePassword|db\.private/);
});
test('CLI exits nonzero for failed required configuration checks, not only thrown errors',()=>{
 const env={...process.env,...websiteEnv(),JWT_SECRET:'replace-with-a-random-secret-at-least-32-characters'};
 const result=spawnSync(process.execPath,[path.resolve(__dirname,'../scripts/sales-agent-preflight.js'),'--target=website','--config-only'],{env,encoding:'utf8'});
 assert.equal(result.status,1,result.stderr);const data=JSON.parse(result.stdout);assert.ok(data.requiredFailures.includes('auth.jwt'));assert.equal(data.externalMessagesSent,0);
});
test('CLI validates target arguments',()=>{assert.deepEqual(cli.parseArgs(['--target=website','--config-only']),{target:'website',configOnly:true});assert.throws(()=>cli.parseArgs(['--target=anything']));assert.throws(()=>cli.parseArgs(['--send']));});

test('Groq multilingual website config is accepted without contacting a provider or exposing its key',()=>{
 const secret='gsk_fixture_readiness_value_not_a_live_credential';
 const env={...websiteEnv(),SUPPORT_AI_PROVIDER:'groq',SUPPORT_MULTILINGUAL:'true',SUPPORT_REPLY_LANGUAGE:'auto',GROQ_API_KEY:secret,GROQ_MODEL:'qwen/qwen3.8-27b'};
 const r=read.configReport({env,target:'website',nodeVersion:'22.16.0',configOnly:true});
 assert.equal(r.configurationReady,true);assert.equal(r.liveProviderVerified,false);assert.equal(r.readyForSelectedTarget,false);
 for(const id of ['assistant.provider','assistant.groq_key','assistant.multilingual'])assert.equal(r.checks.find(c=>c.id===id).status,'pass',id);
 assert.equal(r.checks.find(c=>c.id==='assistant.model_reachability').status,'warn');
 assert.doesNotMatch(JSON.stringify(r),/gsk_fixture_readiness_value_not_a_live_credential/);
});
test('Groq deploy readiness catches missing key and disabled multilingual routing',()=>{
 const env={...websiteEnv(),SUPPORT_AI_PROVIDER:'groq',SUPPORT_MULTILINGUAL:'false',GROQ_API_KEY:''};
 const r=read.configReport({env,target:'website',nodeVersion:'24.0.0'});
 assert.equal(r.configurationReady,false);assert.ok(r.requiredFailures.includes('assistant.groq_key'));assert.ok(r.requiredFailures.includes('assistant.multilingual'));
 const invalid=read.configReport({env:{...websiteEnv(),SUPPORT_AI_PROVIDER:'made-up-provider'},target:'website',nodeVersion:'24.0.0'});
 assert.ok(invalid.requiredFailures.includes('assistant.provider'));
});
