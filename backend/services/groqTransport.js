'use strict';

// Classification and generation share backoff; callers do not retry automatically.
let cooldownUntil = 0;
const failure = (code, message, extra = {}) => Object.assign(new Error(message), {code, ...extra});
function inputBytes(messages) {
  return messages.reduce((n, m) => n + Buffer.byteLength(String(m.content || ''), 'utf8') + 32, 0);
}
async function requestGroq(body, {fetcher = fetch, signal} = {}) {
  if (signal?.aborted) throw signal.reason || failure('CANCELLED', 'Request cancelled');
  const key = process.env.GROQ_API_KEY;
  if (!key) throw failure('GROQ_KEY_MISSING', 'Groq API key missing');
  if (Date.now() < cooldownUntil) throw failure('GROQ_COOLDOWN', 'Groq rate-limit backoff active');
  if (!Array.isArray(body.messages) || inputBytes(body.messages) > 28000) {
    throw failure('FULL_HISTORY_TOO_LARGE', 'The complete supplied context exceeds this request budget');
  }
  try {
    const response = await fetcher('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', redirect: 'error',
      headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
      signal: AbortSignal.any([AbortSignal.timeout(15000), ...(signal ? [signal] : [])]),
      body: JSON.stringify({...body, model: process.env.GROQ_MODEL || 'qwen/qwen3.8-27b', max_completion_tokens: 256, stream: false})
    });
    if (response.status === 429) {
      const header = response.headers?.get?.('retry-after');
      const numeric = Number(header);
      const wait = header && Number.isFinite(numeric) ? numeric * 1000 : Date.parse(header || '') - Date.now();
      cooldownUntil = Date.now() + Math.max(60000, Number.isFinite(wait) ? wait : 60000);
      throw failure('GROQ_RATE_LIMIT', 'Groq rate limit', {status: 429});
    }
    if (!response.ok) throw failure('GROQ_HTTP_ERROR', 'Groq HTTP ' + response.status, {status: response.status});
    const data = await response.json();
    if (signal?.aborted) throw signal.reason || failure('CANCELLED', 'Request cancelled');
    return data;
  } catch (e) {
    if (signal?.aborted) throw signal.reason || e;
    throw e;
  }
}
module.exports = {requestGroq, inputBytes};
