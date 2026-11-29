'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const doctor = require('../scripts/ai-doctor');

const env = {SUPPORT_AI_PROVIDER: 'groq', GROQ_API_KEY: 'gsk_fixture_never_sent_to_provider', SUPPORT_WEBSITE_ONLY: 'true', SUPPORT_MULTILINGUAL: 'true', SUPPORT_REPLY_LANGUAGE: 'auto', GROQ_MODEL: 'qwen/qwen3.8-27b'};
const index = {documents: [{id: 'website', title: 'Website Development', text: 'Approved website service.', url: '/services/web-development'}], mode: 'published-website-retrieval', warnings: ['Bundled public content used for this isolated test.']};
const loadSources = async () => index;

test('default Groq diagnostics use current website knowledge without provider requests or secret output', async () => {
  let calls = 0;
  const report = await doctor.run({env, dependencies: {loadSources, fetcher: async () => {calls++; throw Error('unexpected provider call');}}});
  assert.equal(calls, 0); assert.equal(report.configurationReady, true); assert.equal(report.modelVerified, false);
  assert.equal(report.provider, 'groq'); assert.equal(report.documents, 1); assert.equal(report.exitCode, 0);
  assert.equal(report.externalMessagesSent, 0); assert.equal(report.calendarEventsCreated, 0);
  const lines = []; doctor.printReport(report, {log: (...values) => lines.push(values.join(' '))});
  assert.doesNotMatch(JSON.stringify(report) + lines.join('\n'), /gsk_fixture_never_sent_to_provider/);
  assert.match(lines.join('\n'), /configuration only/i);
});

test('missing Groq key and wrong grounding fail before a provider request', async () => {
  for (const changes of [{GROQ_API_KEY: ''}, {SUPPORT_WEBSITE_ONLY: 'false'}]) {
    let calls = 0;
    const report = await doctor.run({env: {...env, ...changes}, args: ['--generate'], dependencies: {loadSources, fetcher: async () => {calls++;}}});
    assert.equal(report.configurationReady, false); assert.equal(report.exitCode, 1); assert.equal(calls, 0);
  }
});

test('an explicit synthetic Groq request verifies only a completed provider route', async () => {
  let seen;
  const report = await doctor.run({env, args: ['--generate'], dependencies: {
    loadSources, fetcher: async () => ({ok: true}),
    reply: async (question, history, options) => {
      seen = {question, history, documents: options.documents};
      await options.fetcher('https://provider.invalid/synthetic');
      return {text: 'What should customers do on your website?', mode: 'website-groq-rag', language: 'en'};
    }
  }});
  assert.equal(report.providerRequests, 1); assert.equal(report.modelVerified, true); assert.equal(report.exitCode, 0);
  assert.deepEqual(seen.history, []); assert.equal(seen.documents, index.documents); assert.match(seen.question, /restaurant/);
});

test('fallback and a fabricated model mode without transport do not count as inference', async () => {
  for (const [mode, request] of [['website-extract', true], ['website-groq-rag', false]]) {
    const report = await doctor.run({env, args: ['--generate'], dependencies: {loadSources, fetcher: async () => ({ok: true}), reply: async (_question, _history, options) => {
      if (request) await options.fetcher('https://provider.invalid/synthetic');
      return {text: 'Useful fallback.', mode};
    }}});
    assert.equal(report.exitCode, 1); assert.equal(report.modelVerified, false);
  }
});

test('knowledge mode never attempts generation and reports an explicit request as unverified', async () => {
  for (const args of [[], ['--generate']]) {
    const report = await doctor.run({env: {...env, SUPPORT_AI_PROVIDER: 'knowledge'}, args, dependencies: {loadSources, reply: () => {throw Error('must not run');}}});
    assert.equal(report.providerRequests, 0); assert.equal(report.modelVerified, false); assert.equal(report.exitCode, args.length ? 1 : 0);
  }
});

test('warm-up cannot trigger Groq generation and Ollama default is offline', async () => {
  const warm = await doctor.run({env, args: ['--warm'], dependencies: {loadSources}});
  assert.equal(warm.exitCode, 1); assert.equal(warm.providerRequests, 0);
  const local = await doctor.run({env: {SUPPORT_AI_PROVIDER: 'ollama'}, dependencies: {loadSources, fetcher: () => {throw Error('must not run');}}});
  assert.equal(local.providerRequests, 0); assert.equal(local.exitCode, 0); assert.equal(local.modelVerified, false);
});

test('provider errors are summarized without leaking raw secrets or URLs', async () => {
  const secret = 'credential=do-not-print-or-send';
  const report = await doctor.run({env, args: ['--generate'], dependencies: {loadSources, reply: async () => {throw Object.assign(Error(secret), {status: 401});}}});
  assert.equal(report.exitCode, 1); assert.doesNotMatch(JSON.stringify(report), /do-not-print-or-send/);
  assert.match(JSON.stringify(report), /HTTP 401/);
  assert.doesNotMatch(doctor.safeFailure(Error(secret)), /do-not-print-or-send/);
});

test('empty knowledge and unsupported website provider fail visibly', async () => {
  const missing = await doctor.run({env, dependencies: {loadSources: async () => ({documents: []})}});
  assert.equal(missing.configurationReady, false); assert.equal(missing.exitCode, 1);
  const legacy = await doctor.run({env: {...env, SUPPORT_AI_PROVIDER: 'claude', ANTHROPIC_API_KEY: 'fixture_anthropic'}, dependencies: {loadSources}});
  assert.equal(legacy.exitCode, 1); assert.equal(legacy.providerRequests, 0);
  assert.throws(() => doctor.parseArgs(['--send']));
});
