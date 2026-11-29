#!/usr/bin/env node
'use strict';
// Run from an extracted 3.22 release. The previous installation is read only.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { parseEnv } = require('node:util');
const { spawn } = require('node:child_process');

const RELEASE = '3.22.0';
const LOCAL_SETTINGS = Object.freeze({
  SEED_DEFAULTS: 'false', ADMIN_SYNC_PASSWORD: 'false',
  CCH_AUTOPILOT_MODE: 'simulation', CCH_AUTOPILOT_ALLOW_SEND: 'false',
  CCH_DISABLE_OUTBOUND_NOTIFICATIONS: 'true', CCH_AUTOPILOT_WORKER: 'off',
  CCH_BACKGROUND_WORKER: 'cron', OWNER_NOTIFY_WORKER: 'cron', EMAIL_OUTBOX_WORKER: 'cron'
});
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function envLiteral(value) {
  const text = String(value);
  if (/[\r\n]/.test(text)) throw new Error('A staging value contains a line break.');
  if (/^[A-Za-z0-9_./:\\-]+$/.test(text)) return text;
  if (!text.includes('"')) return '"' + text + '"';
  if (!text.includes("'")) return "'" + text + "'";
  throw new Error('A custom storage path cannot be represented safely in the environment file. Preserve that path manually.');
}
function within(root, file) {
  const relative = path.relative(root, file);
  return relative !== '' && !relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative);
}
function regular(file) {
  try { const info = fs.lstatSync(file); return info.isFile() && !info.isSymbolicLink(); } catch { return false; }
}
function updateSettings(raw, values) {
  const original = parseEnv(raw);
  for (const key of Object.keys(values)) if (/[\r\n]/.test(original[key] || '')) throw new Error('A staging setting is not a scalar value. No configuration copied.');
  const output = raw.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => {
    const match = line.match(/^\s*(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/);
    if (!match || !Object.hasOwn(values, match[1])) return true;
    // Control values in a real .env are scalar. Refuse ambiguous multiline edits.
    const value = parseEnv(line)[match[1]];
    if (/[\r\n]/.test(value || '')) throw new Error('A staging setting is not a scalar value. No configuration copied.');
    return false;
  });
  while (output.length && !output[output.length - 1].trim()) output.pop();
  output.push('', '# CoffeeCODEHub 3.22 local upgrade: staged with outbound delivery disabled.');
  for (const [key, value] of Object.entries(values)) output.push(key + '=' + envLiteral(value));
  return output.join('\n') + '\n';
}
function verifyRelease(root) {
  const file = path.join(root, 'release-manifest.json');
  if (!regular(file)) throw new Error('Release manifest is missing. Extract the complete release ZIP.');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (manifest.version !== RELEASE || !Array.isArray(manifest.files) || manifest.files.length < 10) throw new Error('Unexpected release manifest.');
  const seen = new Set();
  for (const entry of manifest.files) {
    if (!entry || typeof entry.path !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256 || '') || seen.has(entry.path)) throw new Error('Invalid release manifest entry.');
    const target = path.resolve(root, entry.path);
    if (!within(root, target) || !regular(target) || sha(fs.readFileSync(target)) !== entry.sha256) throw new Error('Release file differs: ' + entry.path);
    // Resolving an ancestor symlink must not let a manifest check escape the release.
    if (!within(fs.realpathSync(root), fs.realpathSync(target))) throw new Error('Release contains an external link.');
    seen.add(entry.path);
  }
  if (!seen.has('scripts/upgrade-from.cjs') || !seen.has('backend/server.js') || !seen.has('frontend/package.json')) throw new Error('Incomplete release manifest.');
  return manifest.files.length;
}
function rejectLinks(directory) {
  const info = fs.lstatSync(directory);
  if (info.isSymbolicLink()) throw new Error('Uploads contain a linked directory. Preserve that storage path manually.');
  if (!info.isDirectory()) throw new Error('Uploads path is not a directory.');
  for (const item of fs.readdirSync(directory, {withFileTypes: true})) {
    const file = path.join(directory, item.name);
    if (item.isSymbolicLink()) throw new Error('Uploads contain a linked file. Preserve that storage path manually.');
    if (item.isDirectory()) rejectLinks(file);
    else if (!item.isFile()) throw new Error('Uploads contain a special filesystem object.');
  }
}
function stageUpgrade(from, destination) {
  const source = fs.realpathSync(from), target = fs.realpathSync(destination);
  if (source === target || within(source, target) || within(target, source)) throw new Error('Use a separate sibling release folder.');
  const oldPackage = path.join(source, 'package.json');
  if (!regular(oldPackage)) throw new Error('Previous project package.json is missing.');
  const identity = JSON.parse(fs.readFileSync(oldPackage, 'utf8'));
  if (identity.name !== 'coffeecodehub-fullstack' || !/^3\.(?:21|22)\./.test(identity.version || '')) throw new Error('Expected an existing CoffeeCODEHub 3.21 or 3.22 project.');
  const oldEnv = path.join(source, 'backend', '.env');
  if (!regular(oldEnv) || fs.statSync(oldEnv).size > 1024 * 1024) throw new Error('Previous backend/.env is missing or invalid.');
  const original = fs.readFileSync(oldEnv, 'utf8'), config = parseEnv(original);
  if (!config.MONGO_URI) throw new Error('Previous backend/.env has no MONGO_URI. No configuration copied.');
  const marker = path.join(target, '.upgrade-state.json');
  if (fs.existsSync(marker)) {
    const previous = JSON.parse(fs.readFileSync(marker, 'utf8'));
    if (previous.version !== RELEASE || previous.source !== source) throw new Error('This release was staged from a different installation.');
    if (!regular(path.join(target, 'backend', '.env'))) throw new Error('Staged backend configuration is missing.');
    const staged = parseEnv(fs.readFileSync(path.join(target, 'backend', '.env'), 'utf8'));
    if (Object.entries(LOCAL_SETTINGS).some(([key, value]) => staged[key] !== value)) throw new Error('Staged runtime settings changed. Review the new folder before rerunning this installer.');
    return {alreadyStaged: true, customUploads: previous.customUploads === true};
  }
  for (const relative of ['backend/.env', 'frontend/.env.local', 'backend/uploads']) {
    if (fs.existsSync(path.join(target, relative))) throw new Error('Destination already has ' + relative + '. Use a fresh extracted folder.');
  }
  const settings = {...LOCAL_SETTINGS};
  // Custom persistent media storage keeps its existing location. Do not duplicate it.
  if (config.UPLOAD_DIR && !path.isAbsolute(config.UPLOAD_DIR)) settings.UPLOAD_DIR = path.resolve(source, 'backend', config.UPLOAD_DIR).replace(/\\/g, '/');
  const localEnv = updateSettings(original, settings);
  const effective = parseEnv(localEnv);
  for (const [key, value] of Object.entries(settings)) if (effective[key] !== String(value)) throw new Error('Staging configuration verification failed. No configuration copied.');
  // Check copied credentials in memory without logging them.
  for (const [key, value] of Object.entries(config)) {
    if (!Object.hasOwn(settings, key) && effective[key] !== value) throw new Error('Configuration preservation check failed. No configuration copied.');
  }
  const oldUploads = path.join(source, 'backend', 'uploads');
  if (!config.UPLOAD_DIR && fs.existsSync(oldUploads)) rejectLinks(oldUploads);
  const created = [];
  try {
    const envTarget = path.join(target, 'backend', '.env');
    fs.writeFileSync(envTarget, localEnv, {flag: 'wx', mode: 0o600}); created.push(envTarget);
    const oldFront = path.join(source, 'frontend', '.env.local');
    const newFront = path.join(target, 'frontend', '.env.local');
    if (regular(oldFront)) fs.copyFileSync(oldFront, newFront, fs.constants.COPYFILE_EXCL);
    else fs.writeFileSync(newFront, 'NEXT_PUBLIC_API_URL=http://localhost:5000/api\nNEXT_PUBLIC_SITE_URL=http://localhost:3000\nAPI_INTERNAL_URL=http://localhost:5000/api\n', {flag: 'wx', mode: 0o600});
    created.push(newFront); fs.chmodSync(newFront, 0o600);
    if (!config.UPLOAD_DIR && fs.existsSync(oldUploads)) {
      const newUploads = path.join(target, 'backend', 'uploads'); created.push(newUploads);
      fs.cpSync(oldUploads, newUploads, {recursive: true, force: false, errorOnExist: true});
    }
    fs.writeFileSync(marker, JSON.stringify({version: RELEASE, source, stagedAt: new Date().toISOString(), customUploads: Boolean(config.UPLOAD_DIR)}, null, 2) + '\n', {flag: 'wx', mode: 0o600});
    return {alreadyStaged: false, customUploads: Boolean(config.UPLOAD_DIR)};
  } catch (error) {
    for (const file of created.reverse()) fs.rmSync(file, {recursive: true, force: true});
    throw error;
  }
}
async function npm(root, args) {
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npm';
  const argv = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm ' + args.join(' ')] : args;
  const env = {...process.env, ...LOCAL_SETTINGS, npm_config_audit: 'false', npm_config_fund: 'false', NEXT_TELEMETRY_DISABLED: '1'};
  // Install/build use child-process variables; the copied secrets are never printed.
  delete env.NODE_OPTIONS;
  return new Promise((resolve, reject) => {
    const child = spawn(command, argv, {cwd: root, env, stdio: 'inherit', windowsHide: false});
    child.once('error', () => reject(new Error('Could not start npm. Check the Node installation.')));
    child.once('exit', code => code === 0 ? resolve() : reject(new Error('npm stage failed (' + args.join(' ') + '). The previous installation is unchanged.')));
  });
}
async function main() {
  const root = path.resolve(__dirname, '..'), args = process.argv.slice(2);
  const allowed = new Set(['--from', '--install', '--verify']);
  let from;
  for (let i = 0; i < args.length; i++) {
    if (!allowed.has(args[i])) throw new Error('Unknown upgrade option.');
    if (args[i] === '--from') {from = args[++i]; if (!from || from.startsWith('--')) throw new Error('--from needs the previous project folder.');}
  }
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (!(major === 24 || major === 22 && minor >= 16)) throw new Error('Use Node 22.16+ within 22.x, or Node 24.x.');
  if (!from) throw new Error('Use node scripts/upgrade-from.cjs --from "previous-project-folder" --install --verify');
  console.log('Checking complete release files...');
  console.log('Release integrity PASS: ' + verifyRelease(root) + ' files.');
  const staged = stageUpgrade(path.resolve(from), root);
  console.log(staged.alreadyStaged ? 'Existing staged configuration retained.' : 'Configuration and default uploads copied; previous folder preserved.');
  console.log('Outbound delivery is disabled in this new folder. No database connection has been made.');
  if (staged.customUploads) console.log('Custom upload storage still points to its existing location; preserve that directory.');
  if (args.includes('--install')) {
    await npm(root, ['ci', '--prefix', 'backend', '--include=dev', '--no-audit', '--no-fund']);
    await npm(root, ['ci', '--prefix', 'frontend', '--include=dev', '--no-audit', '--no-fund']);
  }
  if (args.includes('--verify')) await npm(root, ['run', 'verify:release']);
  console.log('\nUPGRADE STAGED: ' + RELEASE + '\nFolder: ' + root);
  console.log('Stop the previous local servers before starting the new folder.');
  console.log('Terminal 1: npm run dev:backend\nTerminal 2: npm run dev:frontend');
  console.log('For a bounded mission/research pass: npm run jobs:once');
  console.log('Read START-HERE-3.22.md for the Command Center and deployment steps.');
}
module.exports = {stageUpgrade, updateSettings, verifyRelease, LOCAL_SETTINGS};
if (require.main === module) main().catch(error => { console.error('UPGRADE STOPPED:', error.message); process.exitCode = 1; });
