'use strict';

// Read-only diagnostics. The default performs no provider requests or database writes.
// --generate is an explicit synthetic inference test; --warm is Ollama-only.
const path = require('node:path');

function parseArgs(args = []) {
  const options = {generate: false, warm: false};
  for (const arg of args) {
    if (arg === '--generate') options.generate = true;
    else if (arg === '--warm') options.warm = true;
    else throw new Error('Use --generate for a synthetic model test or --warm for Ollama.');
  }
  return options;
}

function safeFailure(error) {
  const code = String(error?.code || error?.cause?.code || '');
  if (code === 'ECONNREFUSED') return 'Provider connection refused. Check the selected provider and server availability.';
  if (code === 'GROQ_KEY_MISSING') return 'Groq API key is missing in this process.';
  if (code === 'GROQ_RATE_LIMIT' || code === 'GROQ_COOLDOWN') return 'Groq rate limit or cooldown prevented this test. No automatic retry was made.';
  if (code === 'FULL_HISTORY_TOO_LARGE') return 'The synthetic request exceeded the configured context budget.';
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'Provider request timed out or was cancelled.';
  const status = Number(error?.status);
  if (Number.isInteger(status) && status >= 400 && status <= 599) return 'Provider returned HTTP ' + status + '.';
  return 'AI check could not complete. Inspect server-side configuration and provider availability; raw exception details were suppressed.';
}

async function run({env = process.env, args = [], dependencies = {}} = {}) {
  const options = parseArgs(args);
  const provider = String(env.SUPPORT_AI_PROVIDER || 'knowledge').trim().toLowerCase();
  const grounded = env.SUPPORT_WEBSITE_ONLY !== 'false';
  const report = {
    provider, websiteOnly: grounded,
    multilingual: env.SUPPORT_MULTILINGUAL === 'true',
    replyLanguage: env.SUPPORT_REPLY_LANGUAGE || 'en',
    model: provider === 'groq' ? env.GROQ_MODEL || 'qwen/qwen3.8-27b'
      : provider === 'ollama' ? env.SUPPORT_OLLAMA_MODEL || env.ASSISTANT_LOCAL_MODEL || 'qwen2.5:3b'
      : provider === 'claude' ? env.ANTHROPIC_MODEL || 'claude-haiku-4-5' : null,
    keyAvailable: provider === 'groq' ? !!env.GROQ_API_KEY?.trim()
      : provider === 'claude' ? !!env.ANTHROPIC_API_KEY?.trim() : null,
    providerRequests: 0, modelVerified: false, configurationReady: false,
    externalMessagesSent: 0, calendarEventsCreated: 0,
    checks: [], exitCode: 0
  };
  const add = (id, status, detail) => report.checks.push({id, status, detail});
  if (!['groq', 'knowledge', 'ollama', 'claude'].includes(provider)) {
    add('provider', 'fail', 'Unsupported SUPPORT_AI_PROVIDER. Choose knowledge, groq or ollama for the website assistant.');
  }
  if (report.keyAvailable === false) add('credentials', 'fail', provider === 'groq' ? 'Set GROQ_API_KEY in the backend environment.' : 'Set ANTHROPIC_API_KEY in the backend environment.');
  if (provider === 'claude' && grounded) add('routing', 'fail', 'The strict published-website route currently supports Groq, Ollama or knowledge. Claude is a legacy route; selecting it here does not activate generation.');
  if (provider === 'groq' && !grounded) add('routing', 'fail', 'Groq support is on the published-website route. Set SUPPORT_WEBSITE_ONLY=true.');
  if (provider === 'groq' && !report.multilingual) add('multilingual', 'warn', 'SUPPORT_MULTILINGUAL is not true. The general multilingual conversation router is disabled.');
  if (report.replyLanguage !== 'auto') add('language', 'warn', 'Reply language is configured as ' + (['en', 'roman', 'urdu'].includes(report.replyLanguage) ? report.replyLanguage : 'a fixed or unrecognized value') + '. Use auto when replies should follow the customer.');
  if (options.warm && provider !== 'ollama') add('warm', 'fail', 'Warm-up is only supported for Ollama. Hosted Groq inference does not need a local warm-up.');

  const loadSources = dependencies.loadSources || (() => require('../services/websiteSources').loadWebsiteSources());
  const index = await loadSources();
  report.documents = Array.isArray(index.documents) ? index.documents.length : 0;
  report.knowledgeMode = index.mode || 'published-website-retrieval';
  report.sourceWarnings = (index.warnings || []).filter(w => typeof w === 'string');
  if (!report.documents) add('knowledge', 'fail', 'No approved public knowledge documents were loaded.');
  else add('knowledge', 'pass', 'The current website source loader returned approved public documents. A standalone CLI without a database connection uses bundled public content.');
  report.configurationReady = !report.checks.some(c => c.status === 'fail');
  if (!report.configurationReady) { report.exitCode = 1; return report; }
  if (provider === 'knowledge') {
    add('generation', 'info', 'Knowledge-only mode. No generative model is selected; no model request was sent.');
    if (options.generate) { add('live-test', 'fail', '--generate requested inference, but SUPPORT_AI_PROVIDER=knowledge.'); report.exitCode = 1; }
    return report;
  }
  if (!options.generate && !options.warm) {
    add('live-test', 'info', 'Configuration only. Provider reachability, model access and answer quality are not verified. Use npm run ai:diagnose for a synthetic inference request.');
    return report;
  }
  const rawFetch = dependencies.fetcher || fetch;
  const fetcher = async (...values) => { report.providerRequests++; return rawFetch(...values); };
  try {
    if (options.warm) {
      const support = dependencies.support || require('../services/supportModel');
      const config = support.ollamaConfig();
      const url = support.allowedModelUrl(env.SUPPORT_OLLAMA_URL || env.ASSISTANT_LOCAL_URL || 'http://127.0.0.1:11434');
      const warmed = await fetcher(url, {
        method: 'POST', redirect: 'error', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({model: config.model, messages: [], stream: false, keep_alive: config.keepAlive, options: {num_ctx: config.context}}),
        signal: AbortSignal.timeout(config.timeout)
      });
      if (!warmed.ok) throw Object.assign(new Error('Warm-up failed'), {status: warmed.status});
      await warmed.json();
      add('warm', 'pass', 'Ollama accepted the model warm-up request. A useful answer has not been verified by warm-up alone.');
    }
    if (options.generate) {
      const question = 'I need a restaurant website with a menu, online booking and an admin panel. What should we clarify next?';
      const reply = dependencies.reply || require('../services/supportModel').replyFromSupport;
      const start = Date.now();
      const result = await reply(question, [], {fetcher, forceModel: true, documents: index.documents});
      report.elapsedMs = Date.now() - start;
      report.responseMode = result.mode || 'unknown';
      report.responseLanguage = result.language || null;
      report.answer = typeof result.text === 'string' ? result.text : '';
      const expectedModes = provider === 'groq' ? ['website-groq-rag'] : provider === 'ollama' ? ['ollama-rag', 'website-ollama-selection'] : ['claude'];
      report.modelVerified = report.providerRequests > 0 && expectedModes.includes(result.mode) && !!report.answer.trim();
      add('live-test', report.modelVerified ? 'pass' : 'fail', report.modelVerified
        ? result.mode === 'website-ollama-selection' ? 'Ollama source selection completed; the final answer is composed from approved website information.' : 'One synthetic provider-backed reply completed. This is not a full conversation-quality or live deployment certification.'
        : 'The assistant returned a fallback or did not reach the selected model. A useful fallback does not verify model inference.');
      if (!report.modelVerified) report.exitCode = 1;
    }
  } catch (error) {
    add('live-test', 'fail', safeFailure(error));
    report.exitCode = 1;
  }
  return report;
}

function printReport(report, output = console) {
  output.log('Support provider:', report.provider);
  output.log('Website-only grounding:', report.websiteOnly);
  output.log('Multilingual routing:', report.multilingual ? 'enabled' : 'disabled');
  output.log('Reply language:', report.replyLanguage);
  output.log('Public knowledge documents:', report.documents);
  if (report.model) output.log('Model:', report.model);
  if (report.keyAvailable !== null) output.log('Provider key:', report.keyAvailable ? 'AVAILABLE' : 'MISSING');
  for (const warning of report.sourceWarnings || []) output.log('SOURCE NOTE:', warning);
  for (const check of report.checks) output.log(check.status.toUpperCase() + ':', check.detail);
  if (report.answer) output.log('Answer:', report.answer);
  if (report.responseMode) output.log('Mode:', report.responseMode, 'Elapsed:', report.elapsedMs, 'ms');
  output.log('Provider requests:', report.providerRequests);
  output.log('Model inference verified:', report.modelVerified);
  output.log('External messages sent: 0; calendar events created: 0');
}

async function main() {
  try { process.loadEnvFile(path.resolve(__dirname, '../.env')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const report = await run({args: process.argv.slice(2)});
  printReport(report);
  process.exitCode = report.exitCode;
}

module.exports = {parseArgs, safeFailure, run, printReport};
if (require.main === module) main().catch(() => {
  console.error('AI check could not start. Check Node 22.16+/24, installed backend dependencies and readable backend environment. No raw exception or credential was printed.');
  process.exitCode = 1;
});
