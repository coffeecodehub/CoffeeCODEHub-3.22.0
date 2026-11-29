'use strict';
const fs = require('node:fs');
const path = require('node:path');
const GUARD_SOURCE = fs.readFileSync(path.join(__dirname, 'fixture-network-guard.cjs'), 'utf8');
function createStageEnv(stage, parentEnv, preloadFile) {
  const inherited = parentEnv || process.env;
  const systemKeys = /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|SYSTEMDRIVE|TEMP|TMP|TMPDIR|USERPROFILE|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES(?:\(X86\))?|HOME|LANG|LC_[A-Z_]+|TZ|TERM|NPM_CONFIG_CACHE)$/i;
  const env = Object.fromEntries(Object.entries(inherited).filter(([key]) => systemKeys.test(key)));
  env.NEXT_TELEMETRY_DISABLED = '1';
  env.CCH_AUTOPILOT_MODE = 'simulation';
  env.CCH_AUTOPILOT_ALLOW_SEND = 'false';
  env.CCH_AUTOPILOT_WORKER = 'off';
  env.CCH_BACKGROUND_WORKER = 'cron';
  env.OWNER_NOTIFY_WORKER = 'cron';
  env.EMAIL_OUTBOX_WORKER = 'cron';
  const tests = stage === 'backend-tests' || stage === 'frontend-tests';
  env.NODE_ENV = tests ? 'test' : 'production';
  const guarded = tests || ['imports', 'simulation', 'hiring-simulation'].includes(stage);
  if (guarded) {
    if (!preloadFile) throw new Error('An isolated release stage requires the network guard.');
    env.NODE_OPTIONS = '--require ' + JSON.stringify(String(preloadFile).replace(/\\/g, '/'));
  }
  if (!tests) {
    env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS = 'true';
    env.CCH_RESEARCH_ENABLED = 'false';
    env.ASSISTANT_AI_ENABLED = 'false';
  }
  if (stage === 'build' || stage === 'imports') {
    for (const key of ['NEXT_PUBLIC_API_URL', 'NEXT_PUBLIC_SITE_URL', 'API_INTERNAL_URL']) {
      if (Object.prototype.hasOwnProperty.call(inherited, key)) env[key] = inherited[key];
    }
  }
  if (stage === 'backend-audit' || stage === 'frontend-audit') {
    const auditTransportKeys = /^(?:HTTPS?_PROXY|ALL_PROXY|NO_PROXY|NPM_CONFIG_(?:REGISTRY|PROXY|HTTP_PROXY|HTTPS_PROXY|NOPROXY|CA|CAFILE|STRICT_SSL|USERCONFIG)|NODE_EXTRA_CA_CERTS|NODE_USE_ENV_PROXY|SSL_CERT_FILE)$/i;
    for (const [key, value] of Object.entries(inherited)) {
      if (auditTransportKeys.test(key)) env[key] = value;
    }
  }
  return env;
}
function writePreload(directory) {
  fs.mkdirSync(directory, {recursive: true});
  const file = path.join(directory, 'fixture-network-guard.cjs');
  fs.writeFileSync(file, GUARD_SOURCE, {flag: 'wx'});
  return file;
}
function classifyReleaseCommand(command, args, parentEnv, nodeExecutable) {
  if (!Array.isArray(args) || args.some(value => typeof value !== 'string')) throw new Error('Unknown release command arguments.');
  const env = parentEnv || process.env;
  let npmArgs;
  if (command === (nodeExecutable || process.execPath) && env.npm_execpath && args[0] === env.npm_execpath) {
    npmArgs = args.slice(1);
  } else if (command === 'npm') {
    npmArgs = args;
  } else if (String(command).toLowerCase() === 'cmd.exe' && args.length === 4 && args[0] === '/d' && args[1] === '/s' && args[2] === '/c' && args[3].startsWith('npm ')) {
    npmArgs = args[3].slice(4).split(' ');
  } else {
    throw new Error('Unexpected release executable; no command was run.');
  }
  const stages = {
    'test --prefix backend': 'backend-tests',
    'test --prefix frontend': 'frontend-tests',
    'run check': 'imports',
    'run sales:simulate': 'simulation',
    'run hiring:simulate': 'hiring-simulation',
    'run build': 'build',
    'audit --prefix backend --audit-level=moderate': 'backend-audit',
    'audit --prefix frontend --audit-level=moderate': 'frontend-audit'
  };
  const key = npmArgs.join(' ');
  if (!Object.prototype.hasOwnProperty.call(stages, key) || JSON.stringify(npmArgs) !== JSON.stringify(key.split(' '))) throw new Error('Unexpected release stage; no command was run.');
  return stages[key];
}
function writeReleaseHook(directory, {allowAudit = false} = {}) {
  const guardPath = writePreload(directory);
  const hookPath = path.join(directory, 'release-stage-hook.cjs');
  const hookSource = "'use strict';\nconst cp = require('node:child_process');\n" +
    'const originalSpawnSync = cp.spawnSync;\n' +
    'const inherited = {...process.env};\n' +
    'const guardPath = ' + JSON.stringify(guardPath) + ';\n' +
    'const allowAudit = ' + JSON.stringify(allowAudit === true) + ';\n' +
    createStageEnv.toString() + '\n' + classifyReleaseCommand.toString() + '\n' +
    "cp.spawnSync = function(command, args, options = {}) {\n" +
    "  const stage = classifyReleaseCommand(command, args, inherited, process.execPath);\n" +
    "  if (/^(?:backend|frontend)-audit$/.test(stage) && !allowAudit) return {status: null, error: new Error('Audit not run: explicit --allow-npm-audit is required to send dependency metadata to the npm registry.')};\n" +
    "  const env = createStageEnv(stage, inherited, guardPath);\n" +
    "  console.log('[verification isolation] ' + stage + ': NODE_ENV=' + env.NODE_ENV + (env.NODE_OPTIONS ? '; fixture network guard enabled' : ''));\n" +
    "  return originalSpawnSync.call(this, command, args, {...options, env});\n" +
    "};\nrequire('node:module').syncBuiltinESMExports();\n";
  fs.writeFileSync(hookPath, hookSource, {flag: 'wx'});
  return {guardPath, hookPath};
}
module.exports = {createStageEnv, writePreload, writeReleaseHook, classifyReleaseCommand, GUARD_SOURCE};
