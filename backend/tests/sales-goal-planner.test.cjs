'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {previewGoal, validatePlan, fingerprintPlan, modelSelection} = require('../services/salesGoalPlanner');
const services = [
  {slug: 'web-development', title: 'Website Development'},
  {slug: 'seo-geo', title: 'SEO / GEO'}, {slug: 'video-editing', title: 'Video Editing'}
];
const base = {version: 1, name: 'London restaurants', goal: 'London restaurants for website development',
  city: 'london', industry: 'restaurants', serviceSlug: 'web-development', limit: 5, maxProspects: 20,
  cadence: 'daily', minScore: 40, language: 'en', enrollmentMode: 'review'};
async function env(body) {
  const names = ['SUPPORT_AI_PROVIDER','GROQ_API_KEY','GROQ_MODEL'];
  const prior = names.map(k => [k, process.env[k]]);
  Object.assign(process.env, {SUPPORT_AI_PROVIDER: 'groq', GROQ_API_KEY: 'fixture-key-only', GROQ_MODEL: 'qwen/qwen3.8-27b'});
  try {return await body();} finally {for (const [k,v] of prior) v === undefined ? delete process.env[k] : process.env[k] = v;}
}
test('Roman Urdu goal creates a bounded Lahore plan with no model call', async () => {
  let calls = 0;
  const r = await previewGoal({goal: 'Lahore ke restaurants ke liye website leads dhoondo rozana'}, {services, fetcher: async () => {calls++; throw new Error('No request allowed');}});
  assert.equal(r.ready, true); assert.equal(r.plan.city, 'lahore'); assert.equal(r.plan.industry, 'restaurants');
  assert.equal(r.plan.serviceSlug, 'web-development'); assert.equal(r.plan.enrollmentMode, 'review');
  assert.equal(r.plan.cadence, 'daily'); assert.equal(r.plan.limit, 5); assert.equal(r.plan.maxProspects, 20); assert.equal(calls, 0);
});
test('a country alone never becomes a city in local planning', async () => {
  const r = await previewGoal({goal: 'Pakistan restaurants website development'}, {services, useModel: false});
  assert.deepEqual(r.missing, ['city']); assert.equal(r.ready, false); assert.equal(r.fingerprint, null);
});
test('multiple targets require a deliberate selection', async () => {
  const r = await previewGoal({goal: 'London and Dubai restaurants for websites'}, {services, useModel: false});
  assert.ok(r.missing.includes('city')); assert.equal(r.ready, false);
});
test('negated goals and conflicting city regions remain unresolved', async () => {
  for (const goal of ['Do not research restaurants in Lahore for websites', 'London Ontario restaurants for website development']) {
    const r = await previewGoal({goal}, {services, useModel: false});
    assert.equal(r.ready, false); assert.ok(r.missing.includes('city'));
  }
});
test('an outbound prohibition preserves research targets while preventing automatic enrollment', async () => {
  const r = await previewGoal({goal: 'Find 5 restaurants in Karachi for website development, do not send emails yet', enrollmentMode: 'approved-template'}, {services, useModel: false});
  assert.equal(r.ready, true); assert.equal(r.plan.city, 'karachi'); assert.equal(r.plan.industry, 'restaurants');
  assert.equal(r.plan.enrollmentMode, 'review'); assert.equal(r.templatePreview, null);
  assert.throws(() => validatePlan({...r.plan, enrollmentMode: 'approved-template'}, {services}), /forbids outreach/);
});
test('unsupported businesses-without-websites filter is explained before any research starts', async () => {
  await assert.rejects(previewGoal({goal: 'Find restaurants in Lahore with no website'}, {services, useModel: false}), /requires a public website/);
});
test('an explicit request for two services is not silently reduced to one', async () => {
  const r = await previewGoal({goal: 'London restaurants for website development and SEO'}, {services, useModel: false});
  assert.equal(r.ready, false); assert.ok(r.missing.includes('serviceSlug'));
});
test('explicit target overrides and caps remain reviewable', async () => {
  const r = await previewGoal({goal: 'Restaurants for websites', city: 'karachi', limit: 3, maxProspects: 3}, {services, useModel: false});
  assert.equal(r.ready, true); assert.equal(r.plan.city, 'karachi'); assert.equal(r.plan.limit, 3);
});
test('SEO for websites selects the service, retaining website as business context', async () => {
  const r = await previewGoal({goal: 'London restaurants need SEO for their websites'}, {services, useModel: false});
  assert.equal(r.plan.serviceSlug, 'seo-geo'); assert.equal(r.ready, true);
});
test('invalid bounds, prototype keys and unpublished services are rejected', () => {
  for (const change of [{city: '__proto__'}, {industry: 'constructor'}, {limit: 0}, {limit: 21},
    {maxProspects: 101}, {maxProspects: 1}, {minScore: -1}, {serviceSlug: 'unpublished'},
    {cadence: 'hourly'}, {enrollmentMode: 'send-everyone'}, {language: 'xx-bogus'}]) {
    assert.throws(() => validatePlan({...base, ...change}, {services}));
  }
});
test('automatic English template policy cannot silently send another draft language', () => {
  assert.throws(() => validatePlan({...base, enrollmentMode: 'approved-template', language: 'fr'}, {services}), /draft review/);
  assert.equal(validatePlan({...base, enrollmentMode: 'approved-template'}, {services}).enrollmentMode, 'approved-template');
});
test('fingerprint binds every execution choice and excludes irrelevant client metadata', () => {
  const p = validatePlan(base, {services}), fingerprint = fingerprintPlan(p);
  for (const change of [{limit: 6}, {city: 'karachi'}, {enrollmentMode: 'approved-template'}, {language: 'fr'}, {cadence: 'once'}]) {
    assert.notEqual(fingerprintPlan({...p, ...change}), fingerprint);
  }
  assert.equal(fingerprintPlan({...p, sent: true}), fingerprint);
  assert.equal(validatePlan({...base, allowSend: true}, {services}).allowSend, undefined);
});
test('approval binds the actual published service copy, not only its slug', async () => {
  const input = {...base, enrollmentMode: 'approved-template'};
  const full = services.map(s => ({...s, shortDescription: 'Responsive websites for businesses.'}));
  const first = await previewGoal(input, {services: full, useModel: false});
  const changed = full.map(s => ({...s, shortDescription: 'Websites and customer booking tools.'}));
  const second = await previewGoal(input, {services: changed, useModel: false});
  assert.notEqual(first.fingerprint, second.fingerprint);
  assert.notEqual(first.templatePreview.body, second.templatePreview.body);
  assert.throws(() => validatePlan(first.plan, {services: changed}), /service copy changed/);
  assert.throws(() => validatePlan({...first.plan, templateRevision: 'old-template'}, {services: full}), /template changed/);
});
test('goal secrets are removed before storage and provider interpretation', async () => env(async () => {
  let payload;
  const r = await previewGoal({goal: 'Cherchez des restaurants à Londres pour un site. password=FixtureSecret123'}, {
    services, fetcher: async (url, options) => {
      payload = options.body;
      return {ok: true, status: 200, json: async () => ({choices: [{finish_reason: 'stop', message: {content: JSON.stringify({city: 'london', industry: 'restaurants', serviceSlug: 'web-development'})}}]})};
    }
  });
  assert.equal(r.ready, true); assert.equal(r.proposalSource, 'groq-proposal');
  assert.ok(!payload.includes('FixtureSecret123')); assert.ok(!r.plan.goal.includes('FixtureSecret123'));
  const parsed = JSON.parse(payload); assert.equal(parsed.response_format.type, 'json_schema');
  assert.equal(parsed.response_format.json_schema.strict, true); assert.equal(parsed.max_completion_tokens, 256);
}));
test('provider failure keeps unresolved fields and does not retry', async () => env(async () => {
  let calls = 0;
  const r = await previewGoal({goal: 'Cherchez des entreprises pour moi'}, {
    services, fetcher: async () => {calls++; return {ok: false, status: 500};}
  });
  assert.equal(r.ready, false); assert.equal(calls, 1); assert.equal(r.proposalSource, 'local-fallback');
  assert.ok(r.missing.length); assert.equal(r.fingerprint, null);
}));
test('model output must pass local allowlist even with strict JSON', async () => env(async () => {
  await assert.rejects(modelSelection('Find some businesses', services, {fetcher: async () => ({
    ok: true, status: 200, json: async () => ({choices: [{finish_reason: 'stop', message: {content: JSON.stringify({city: 'internal-host', industry: 'restaurants', serviceSlug: 'web-development'})}}]})
  })}), /Invalid goal/);
}));
test('aborted planning is not reported as a successful fallback', async () => env(async () => {
  const controller = new AbortController(); controller.abort(new Error('cancelled by owner'));
  await assert.rejects(previewGoal({goal: 'Find businesses'}, {services, signal: controller.signal}), /cancelled by owner/);
}));
