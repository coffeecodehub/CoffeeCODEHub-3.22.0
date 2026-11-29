'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const {runProcess} = require('../../scripts/release-process.cjs');
const {redact} = require('../../scripts/release-diagnostics.cjs');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function isRunning(pid) {
  try {
    process.kill(pid, 0);
    if (process.platform === 'linux') {
      // Containers may retain a killed orphan as a zombie until their init
      // reaps it. Such a process cannot execute any more build/test work.
      const stat = fs.readFileSync('/proc/' + pid + '/stat', 'utf8');
      if (stat.slice(stat.lastIndexOf(')') + 2, stat.lastIndexOf(')') + 3) === 'Z') return false;
    }
    return true;
  } catch (error) {
    if (['ESRCH', 'ENOENT'].includes(error.code)) return false;
    throw error;
  }
}

test('a timed-out stage kills its TERM-resistant descendant and preserves an unrelated process', {timeout: 12000}, async t => {
  const unrelated = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {stdio: 'ignore'});
  t.after(() => { try { unrelated.kill('SIGKILL'); } catch {} });
  await new Promise((resolve, reject) => { unrelated.once('spawn', resolve); unrelated.once('error', reject); });
  const descendant = "process.on('SIGTERM',()=>{});console.log('grandchild-ready');setInterval(()=>{},1000);";
  const parent = "const {spawn}=require('node:child_process');const child=spawn(process.execPath,['-e'," +
    JSON.stringify(descendant) + "],{stdio:'inherit'});console.log('fixture-pids:'+process.pid+':'+child.pid);setInterval(()=>{},1000);";
  let pids = [];
  t.after(() => { for (const pid of pids) if (isRunning(pid)) { try { process.kill(pid, 'SIGKILL'); } catch {} } });
  const result = await runProcess(process.execPath, ['-e', parent], {
    env: {...process.env}, timeoutMs: 2000, graceMs: 150, finalizeMs: 700
  });
  const match = result.output.match(/fixture-pids:(\d+):(\d+)/);
  assert.ok(match, 'The real stage and descendant must start before the timeout.');
  pids = match.slice(1).map(Number);
  assert.match(result.output, /grandchild-ready/);
  assert.match(result.failure, /Verification stage timed out/);
  assert.ok(result.durationMs < 6000, 'Termination must not wait for a hanging inherited pipe.');
  for (let attempt = 0; attempt < 20 && pids.some(isRunning); attempt++) await delay(25);
  assert.deepEqual(pids.map(isRunning), [false, false]);
  assert.equal(isRunning(unrelated.pid), true, 'Cleanup must be scoped to the stage process tree.');
});

test('output limits terminate a process and keep captured diagnostic output bounded', async () => {
  const result = await runProcess(process.execPath, ['-e', "process.stdout.write('x'.repeat(8192));setInterval(()=>{},1000)"], {
    env: {...process.env}, maxOutputBytes: 128, timeoutMs: 2000, graceMs: 50, finalizeMs: 500
  });
  assert.equal(Buffer.byteLength(result.output), 128);
  assert.match(result.failure, /Output exceeded the verification limit/);
  assert.ok(result.durationMs < 4000);
});

test('completed stage output still uses the existing secret-redaction boundary', async () => {
  const secret = 'fixture-secret-not-a-provider-key';
  const result = await runProcess(process.execPath, ['-e', 'console.log(' + JSON.stringify(secret) + ')'], {timeoutMs: 2000});
  assert.equal(result.exit, 0); assert.equal(result.failure, null);
  const logged = redact(result.output, [secret]);
  assert.equal(logged.includes(secret), false); assert.match(logged, /\[REDACTED\]/);
});

test('a missing executable finishes with a code and without its private-looking command path', async () => {
  const result = await runProcess('cch-fixture-missing-executable-private-value', [], {timeoutMs: 2000});
  assert.equal(result.exit, null); assert.equal(result.failure, 'ENOENT');
  assert.equal(result.output, '');
});
