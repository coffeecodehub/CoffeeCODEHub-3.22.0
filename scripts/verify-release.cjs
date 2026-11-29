#!/usr/bin/env node
'use strict';
// Original release commands, isolated from private runtime configuration.
const path = require('node:path'), fs = require('node:fs');
const {privateValues, redact, errorExcerpt} = require('./release-diagnostics.cjs');
const {createStageEnv} = require('./release-isolation.cjs');
const {runProcess} = require('./release-process.cjs');
const root = path.resolve(__dirname, '..');
const guard = path.join(__dirname, 'fixture-network-guard.cjs');
const dir = path.join(root, 'release-checks', new Date().toISOString().replace(/[:.]/g, '-'));
const buildOnly = process.argv.includes('--build-only');
const allowAudit = process.argv.includes('--allow-npm-audit');
const gates = [
  ['backend-tests', ['test','--prefix','backend']],
  ['frontend-tests', ['test','--prefix','frontend']],
  ['imports', ['run','check']],
  ['simulation', ['run','sales:simulate']],
  ['hiring-simulation', ['run','hiring:simulate']],
  ['build', ['run','build']],
  ['backend-audit', ['audit','--prefix','backend','--audit-level=moderate']],
  ['frontend-audit', ['audit','--prefix','frontend','--audit-level=moderate']]
];
function npmInvocation(args) {
  if (process.env.npm_execpath && fs.existsSync(process.env.npm_execpath)) return [process.execPath, [process.env.npm_execpath, ...args]];
  return process.platform === 'win32' ? ['cmd.exe', ['/d','/s','/c','npm ' + args.join(' ')]] : ['npm', args];
}
async function runGate(name, args, secrets) {
  const [command, argv] = npmInvocation(args);
  const env = createStageEnv(name, process.env, guard);
  console.log('RUNNING: ' + name + ' (NODE_ENV=' + env.NODE_ENV + ')');
  const result = await runProcess(command, argv, {cwd: root, env,
    onHeartbeat: elapsed => console.log('  Still running: ' + name + ' (' + Math.round(elapsed/1000) + 's)')});
  const log = redact('Node ' + process.version + '; platform ' + process.platform + '\nCommand: npm ' + args.join(' ') + '\n\n' + result.output + '\n' + (result.failure || '') + '\nExit: ' + result.exit + '; Signal: ' + (result.signal || 'none') + '\n', secrets);
  const logPath = path.join(dir, name + '.log'); fs.writeFileSync(logPath, log);
  const passed = result.exit === 0 && !result.failure;
  console.log((passed ? 'PASS: ' : 'FAIL: ') + name + ' — ' + logPath);
  if (!passed) console.log(errorExcerpt(log));
  return {name, status: passed ? 'PASS' : 'FAIL', passed, exit: result.exit, signal: result.signal,
    durationMs: result.durationMs, log: name + '.log'};
}
async function main() {
  fs.mkdirSync(dir, {recursive: true});
  const secrets = privateValues(root), results = [];
  for (const [name,args] of gates.filter(g => !buildOnly || g[0] === 'build')) {
    if (name.endsWith('-audit') && !allowAudit) {
      results.push({name, status: 'NOT_RUN', passed: null, detail: 'Requires explicit --allow-npm-audit; npm audit sends dependency metadata to the registry.'});
      console.log('NOT RUN: ' + name + ' — registry audit is optional and needs --allow-npm-audit.');
      continue;
    }
    results.push(await runGate(name,args,secrets));
  }
  const failed = results.some(r => r.status === 'FAIL');
  const report = {
    version: '3.22.0', status: failed ? 'FAIL' : 'CODE_CHECKS_PASS',
    codeChecksPassed: !failed, passed: !failed, checks: results,
    realGoogleTested: false, realMongoWorkflowsTested: false, browserTested: false,
    note: 'Local code/build checks only. Provider delivery, calendar receipt, browser acceptance and the deployed scheduler require separate verification. NOT_RUN is not PASS.'
  };
  const file = path.join(dir, buildOnly ? 'build-summary.json' : 'summary.json');
  fs.writeFileSync(file, JSON.stringify(report,null,2) + '\n');
  console.log('RESULT: ' + report.status + '\nREPORT: ' + file);
  process.exitCode = failed ? 1 : 0;
}
if (require.main === module) main().catch(e => {console.error('Verification could not finish:', e.code || 'Check local files and dependencies.'); process.exitCode = 1;});
module.exports = {npmInvocation};
