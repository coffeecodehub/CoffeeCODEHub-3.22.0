'use strict';
/**
 * CoffeeCODEHub -> separately installed Sellbird, phase 1.
 * No upstream source is bundled. No general-purpose proxy, scheduler or sender.
 * The ONLY upstream mutation allowed by this module is emergency pause.
 */
const READ_PATHS = Object.freeze({
  today: '/api/today', stats: '/api/stats', setup: '/api/setup-status',
  sending: '/api/sending-mode', companies: '/api/companies',
  prospects: '/api/prospects', outbox: '/api/outbox', conversations: '/api/conversations'
});
const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 4500;
class SalesBridgeError extends Error {
  constructor(code, message, status = 503) { super(message); this.code = code; this.status = status; }
}
function config(env = process.env) {
  const enabled = env.CCH_SALES_ENABLED === 'true';
  const token = String(env.CCH_SELLBIRD_AGENT_TOKEN || '').trim();
  const raw = String(env.CCH_SELLBIRD_URL || 'http://127.0.0.1:5555').trim();
  let url;
  try { url = new URL(raw); } catch { throw new SalesBridgeError('INVALID_URL', 'Set a valid loopback Sellbird URL in the backend environment.'); }
  // Literal loopback only: no arbitrary DNS, internal-network scans or remote proxying.
  if (!['http:', 'https:'].includes(url.protocol) || !['127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new SalesBridgeError('INVALID_URL', 'Sellbird must use a literal loopback origin, such as http://127.0.0.1:5555, without credentials, paths or query strings.');
  }
  if (token && !/^[A-Za-z0-9_-]{43,128}$/.test(token)) {
    throw new SalesBridgeError('INVALID_TOKEN', 'Use the existing Sellbird agent-token value in the backend environment, not the dashboard token or a URL.');
  }
  return {enabled, token, origin: url.origin};
}
function publicStatus(env = process.env) {
  try {
    const c = config(env);
    return {phase: 1, enabled: c.enabled, configured: !!c.token,
      ready: c.enabled && !!c.token, connected: null,
      access: 'read-and-emergency-pause-only', sendingAvailable: false,
      autopilotAvailable: false, upstreamSendingState: 'unknown',
      message: !c.enabled ? 'AI Sales is disabled. Enable it only after setting up a separate paused Sellbird instance.' :
        !c.token ? 'Add the restricted agent token to the backend environment.' :
        'Configuration is ready. A successful read is still needed to confirm connectivity.'};
  } catch (e) {
    return {phase: 1, enabled: env.CCH_SALES_ENABLED === 'true', configured: false, ready: false,
      connected: null, sendingAvailable: false, autopilotAvailable: false,
      upstreamSendingState: 'unknown', code: e.code || 'CONFIGURATION_ERROR',
      message: e instanceof SalesBridgeError ? e.message : 'AI Sales configuration is invalid.'};
  }
}
function cleanResponse(value, token = '', depth = 0) {
  if (depth > 16) return '[nested data omitted]';
  if (typeof value === 'string') return token ? value.split(token).join('[redacted]') : value;
  if (Array.isArray(value)) return value.map(x => cleanResponse(x, token, depth + 1));
  if (value && typeof value === 'object') {
    const out = Object.create(null);
    for (const [key, v] of Object.entries(value)) {
      if (['__proto__','prototype','constructor'].includes(key)) continue;
      out[key] = /token|secret|password|credential|authorization|api.?key|cookie|oauth/i.test(key)
        ? '[redacted]' : cleanResponse(v, token, depth + 1);
    }
    return out;
  }
  return value;
}
async function limitedJson(response, token) {
  if (!/application\/(?:[\w.+-]*\+)?json\b/i.test(response.headers.get('content-type') || '')) {
    throw new SalesBridgeError('BAD_RESPONSE', 'Sellbird returned an unexpected response format.', 502);
  }
  if (Number(response.headers.get('content-length')) > MAX_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw new SalesBridgeError('RESPONSE_TOO_LARGE', 'The Sellbird response exceeded the phase-1 size limit. Use its native dashboard for larger lists.', 502);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new SalesBridgeError('BAD_RESPONSE', 'Sellbird returned an empty response.', 502);
  const chunks = []; let bytes = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        await reader.cancel();
        throw new SalesBridgeError('RESPONSE_TOO_LARGE', 'The Sellbird response exceeded the phase-1 size limit.', 502);
      }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  let data;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new SalesBridgeError('BAD_RESPONSE', 'Sellbird returned invalid JSON.', 502); }
  return cleanResponse(data, token);
}
function createBridge({env = process.env, fetchImpl = globalThis.fetch} = {}) {
  async function request(path, method = 'GET') {
    const c = config(env);
    if (!c.enabled) throw new SalesBridgeError('DISABLED', 'AI Sales is disabled in the backend configuration.');
    if (!c.token) throw new SalesBridgeError('NOT_CONFIGURED', 'The restricted Sellbird agent token is not configured.');
    if (typeof fetchImpl !== 'function') throw new SalesBridgeError('RUNTIME_UNAVAILABLE', 'This connector needs Node.js 22 or newer.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetchImpl(`${c.origin}${path}`, {
        method, redirect: 'error', signal: controller.signal, cache: 'no-store',
        headers: {Accept: 'application/json', Authorization: `Bearer ${c.token}`,
          ...(method === 'POST' ? {'Content-Type': 'application/json'} : {})},
        ...(method === 'POST' ? {body: '{}'} : {})
      });
      if (response.status === 401 || response.status === 403) {
        await response.body?.cancel().catch(() => {});
        // Do not forward a 401: the shared frontend helper would log out the CCH admin.
        throw new SalesBridgeError('UPSTREAM_AUTH', 'Sellbird refused access. Check its restricted agent token and version; your CoffeeCODEHub login is unaffected.', 502);
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw new SalesBridgeError('UPSTREAM_ERROR', `Sellbird returned HTTP ${response.status}. Check the separate runtime.`, 502);
      }
      return await limitedJson(response, c.token);
    } catch (e) {
      if (e instanceof SalesBridgeError) throw e;
      if (controller.signal.aborted) throw new SalesBridgeError('UPSTREAM_TIMEOUT', 'Sellbird did not respond within the connector timeout.', 504);
      // Never reflect fetch errors: URLs, response bodies or tokens may be in them.
      throw new SalesBridgeError('UPSTREAM_UNAVAILABLE', 'Cannot reach the separate Sellbird runtime on this backend machine. Check that its private dashboard is running.', 502);
    } finally { clearTimeout(timeout); }
  }
  return Object.freeze({
    status: () => publicStatus(env),
    read(resource) {
      if (!Object.hasOwn(READ_PATHS, resource)) throw new SalesBridgeError('NOT_ALLOWED', 'This AI Sales resource is not available.', 404);
      return request(READ_PATHS[resource]);
    },
    company(id, view) {
      if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(id)) || !['profile','contacts'].includes(view)) {
        throw new SalesBridgeError('NOT_ALLOWED', 'Invalid company reference or view.', 400);
      }
      return request(`/api/companies/${encodeURIComponent(id)}/${view}`);
    },
    pause(confirmed) {
      if (confirmed !== true) throw new SalesBridgeError('CONFIRMATION_REQUIRED', 'Explicit confirmation is required to pause the separate Sellbird sender.', 400);
      return request('/api/sending/pause', 'POST');
    }
  });
}
module.exports = {createBridge, publicStatus, cleanResponse, config, SalesBridgeError, READ_PATHS, MAX_BYTES};
