'use strict';

const {spawn} = require('node:child_process');
const path = require('node:path');

// Each POSIX stage has its own process group. The negative PID below therefore
// targets only that stage and its descendants, never the verifier's group.
function runProcess(command, args, {
  cwd, env, timeoutMs = 15 * 60000, graceMs = 1000, finalizeMs = 2000,
  maxOutputBytes = 30 * 1024 * 1024, onHeartbeat
} = {}) {
  return new Promise(resolve => {
    const startedAt = Date.now(), chunks = [];
    let child, terminator, bytes = 0, finished = false, stopping = false;
    let failure = null, exit = null, signal = null, closed = false;
    let timeout, heartbeat, forceTimer, finalTimer, cleanupFailure = false;

    function finish() {
      if (finished) return;
      finished = true;
      for (const timer of [timeout, heartbeat, forceTimer, finalTimer]) clearTimeout(timer);
      // A descendant can hold inherited pipes after its parent exits. Closing
      // our read ends and unref'ing the handles bounds finalization even when
      // the operating system could not confirm process-tree termination.
      child?.stdout?.destroy(); child?.stderr?.destroy(); child?.unref();
      if (terminator) { try { terminator.kill(); } catch {} terminator.unref(); }
      resolve({output: Buffer.concat(chunks, bytes).toString('utf8'),
        failure: failure && (cleanupFailure ? failure + ' Process-tree cleanup could not be confirmed.' : failure),
        exit, signal, durationMs: Date.now() - startedAt});
    }
    function signalGroup(value) {
      if (!Number.isSafeInteger(child?.pid) || child.pid <= 0) return;
      try { process.kill(-child.pid, value); }
      catch (error) { if (error.code !== 'ESRCH') cleanupFailure = true; }
    }
    function stop(reason) {
      if (finished || stopping) return;
      stopping = true; failure = reason;
      clearTimeout(timeout);
      if (!Number.isSafeInteger(child?.pid) || child.pid <= 0) { finish(); return; }
      finalTimer = setTimeout(() => {
        if (process.platform !== 'win32') signalGroup('SIGKILL');
        // Lack of a close event means cleanup is unverified, even if a kill
        // request succeeded. The verification stage remains a failure.
        if (!closed) cleanupFailure = true;
        finish();
      }, graceMs + finalizeMs);
      if (process.platform === 'win32') {
        // /PID and /T are deliberately scoped. Never use /IM node.exe or a
        // machine-wide process query; unrelated Node applications must survive.
        const windowsRoot = process.env.SystemRoot || process.env.SYSTEMROOT;
        const taskkill = windowsRoot ? path.join(windowsRoot, 'System32', 'taskkill.exe') : 'taskkill.exe';
        try {
          terminator = spawn(taskkill, ['/PID', String(child.pid), '/T', '/F'], {
            env, windowsHide: true, stdio: 'ignore'
          });
          terminator.once('error', () => { cleanupFailure = true; if (closed) finish(); });
          terminator.once('close', code => {
            cleanupFailure ||= code !== 0;
            terminator = null;
            if (closed) finish();
          });
        } catch { cleanupFailure = true; if (closed) finish(); }
      } else {
        signalGroup('SIGTERM');
        forceTimer = setTimeout(() => signalGroup('SIGKILL'), graceMs);
      }
    }
    function collect(data) {
      if (finished || stopping) return;
      const chunk = Buffer.isBuffer(data) ? data : Buffer.from(data);
      const available = Math.max(0, maxOutputBytes - bytes);
      if (available) { const kept = chunk.subarray(0, available); chunks.push(kept); bytes += kept.length; }
      if (chunk.length > available) stop('Output exceeded the verification limit.');
    }
    try {
      child = spawn(command, args, {
        cwd, env, detached: process.platform !== 'win32', windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
    } catch (error) {
      failure = /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'Could not start the verification command.';
      finish(); return;
    }
    child.stdout.on('data', collect); child.stderr.on('data', collect);
    child.once('error', error => {
      failure ||= /^[A-Z0-9_]+$/.test(error.code || '') ? error.code : 'Could not start the verification command.';
      if (child.pid) stop(failure); else finish();
    });
    child.once('exit', (code, value) => { exit = code; signal = value || null; });
    child.once('close', (code, value) => {
      closed = true; exit = code; signal = value || null;
      if (!stopping) { finish(); return; }
      if (process.platform !== 'win32') {
        // A child may close its streams before a TERM-resistant descendant
        // exits. Complete cleanup before resolving, even in that case.
        signalGroup('SIGKILL'); finish();
      } else if (!terminator) finish();
    });
    timeout = setTimeout(() => stop('Verification stage timed out.'), timeoutMs);
    if (onHeartbeat) heartbeat = setInterval(() => onHeartbeat(Date.now() - startedAt), 30000);
  });
}

module.exports = {runProcess};
