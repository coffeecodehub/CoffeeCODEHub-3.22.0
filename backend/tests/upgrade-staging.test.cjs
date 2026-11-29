'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {parseEnv} = require('node:util');
const {stageUpgrade, updateSettings, LOCAL_SETTINGS} = require('../../scripts/upgrade-from.cjs');
function fixture(t) {
  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'cch-upgrade-fixture-'));
  t.after(() => fs.rmSync(parent, {recursive: true, force: true}));
  const old = path.join(parent, 'old'), next = path.join(parent, 'next');
  for (const root of [old, next]) for (const sub of ['backend','frontend']) fs.mkdirSync(path.join(root, sub), {recursive: true});
  fs.writeFileSync(path.join(old, 'package.json'), JSON.stringify({name:'coffeecodehub-fullstack',version:'3.21.0'}));
  const raw = '# fixture only\nMONGO_URI=mongodb://127.0.0.1:27017/fixture\nJWT_SECRET="fictional-secret-1234567890"\nCCH_AUTOPILOT_ENCRYPTION_KEY=fixture-stable-key\nGROQ_API_KEY=fixture-only-not-a-real-key\nSUPPORT_AI_PROVIDER=groq\nCCH_AUTOPILOT_MODE=live\nCCH_AUTOPILOT_ALLOW_SEND=true\nSEED_DEFAULTS=true\n';
  fs.writeFileSync(path.join(old,'backend','.env'), raw);
  fs.writeFileSync(path.join(old,'frontend','.env.local'), 'NEXT_PUBLIC_SITE_URL=http://localhost:3000\n');
  fs.mkdirSync(path.join(old,'backend','uploads')); fs.writeFileSync(path.join(old,'backend','uploads','fixture.txt'), 'saved media fixture');
  return {old,next,raw};
}
test('upgrade preserves old installation and credentials while staging delivery off', t => {
  const {old,next,raw} = fixture(t); const r = stageUpgrade(old,next);
  assert.equal(r.alreadyStaged,false); assert.equal(fs.readFileSync(path.join(old,'backend','.env'),'utf8'),raw);
  const config = parseEnv(fs.readFileSync(path.join(next,'backend','.env'),'utf8'));
  for (const key of ['MONGO_URI','JWT_SECRET','CCH_AUTOPILOT_ENCRYPTION_KEY','GROQ_API_KEY','SUPPORT_AI_PROVIDER']) assert.equal(config[key], parseEnv(raw)[key]);
  for (const [key,value] of Object.entries(LOCAL_SETTINGS)) assert.equal(config[key],value);
  assert.equal(fs.readFileSync(path.join(next,'backend','uploads','fixture.txt'),'utf8'),'saved media fixture');
  assert.equal(stageUpgrade(old,next).alreadyStaged,true);
});
test('upgrade refuses an existing destination configuration and a nested source', t => {
  const {old,next} = fixture(t); const env=path.join(next,'backend','.env');fs.writeFileSync(env,'private fixture');
  assert.throws(()=>stageUpgrade(old,next),/Destination already/);assert.equal(fs.readFileSync(env,'utf8'),'private fixture');
  assert.throws(()=>stageUpgrade(old,path.join(old,'backend')),/separate sibling/);
});
test('a resumed installer does not silently re-enable or reset an altered runtime policy', t => {
  const {old,next} = fixture(t);stageUpgrade(old,next);
  const file=path.join(next,'backend','.env');const altered=fs.readFileSync(file,'utf8').replace('CCH_AUTOPILOT_ALLOW_SEND=false','CCH_AUTOPILOT_ALLOW_SEND=true');fs.writeFileSync(file,altered);
  assert.throws(()=>stageUpgrade(old,next),/settings changed/);assert.equal(fs.readFileSync(file,'utf8'),altered);
});
test('relative custom storage retains its original resolved location', t => {
  const {old,next}=fixture(t);fs.appendFileSync(path.join(old,'backend','.env'),'UPLOAD_DIR=./shared-media\n');
  assert.equal(stageUpgrade(old,next).customUploads,true);
  const config=parseEnv(fs.readFileSync(path.join(next,'backend','.env'),'utf8'));
  assert.equal(config.UPLOAD_DIR,path.resolve(old,'backend','shared-media').replace(/\\/g,'/'));
  assert.equal(fs.existsSync(path.join(next,'backend','uploads')),false);
});
test('custom upload paths with apostrophes, spaces and hash signs survive dotenv parsing', t => {
  const {old,next}=fixture(t);const renamed=old+" it's #1";fs.renameSync(old,renamed);
  fs.appendFileSync(path.join(renamed,'backend','.env'),'UPLOAD_DIR=./shared-media\n');stageUpgrade(renamed,next);
  const config=parseEnv(fs.readFileSync(path.join(next,'backend','.env'),'utf8'));
  assert.equal(config.UPLOAD_DIR,path.resolve(renamed,'backend','shared-media').replace(/\\/g,'/'));
});
test('multiline control values are refused without corrupting unrelated secrets', () => {
  assert.throws(()=>updateSettings('CCH_AUTOPILOT_MODE="live\nmore"\nJWT_SECRET=fixture\n',LOCAL_SETTINGS),/not a scalar/);
  const result=parseEnv(updateSettings('JWT_SECRET="fixture\nsecret"\nCCH_AUTOPILOT_MODE=live\n',LOCAL_SETTINGS));
  assert.equal(result.JWT_SECRET,'fixture\nsecret');assert.equal(result.CCH_AUTOPILOT_MODE,'simulation');
});
