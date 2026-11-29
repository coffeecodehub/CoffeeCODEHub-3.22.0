'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { model, models } = require('../services/autopilot/memoryFixture');
const { createController, qualifyProspect } = require('../services/salesCommandCenter');
const planner = require('../services/salesGoalPlanner');
const policy = require('../services/autopilot/policy');
const { CITIES, INDUSTRIES } = require('../services/salesResearch');

const ADMIN = 'a'.repeat(24);
const service = { slug: 'web-development', title: 'Website Development', shortDescription: 'Responsive business websites.' };
const basePlan = { version: 1, name: 'Fictional restaurants research', goal: 'Find London restaurants for website development.',
  city: 'london', industry: 'restaurants', serviceSlug: service.slug, limit: 2, maxProspects: 4,
  cadence: 'once', minScore: 40, language: 'en', enrollmentMode: 'review' };

async function fixture(overrides = {}) {
  const db = models();
  const missionModels = {
    Mission: model({ status: 'running', revision: 1, discoveryRuns: 0, discoveryFailures: 0,
      noProgressRuns: 0, discoveryExhausted: false, lastError: '' }, ['requestKey', 'campaign']),
    Prospect: model({ needsAttention: '', lastError: '', researched: false, draftReady: false, qualified: false, eligible: false }, ['key']),
    Runtime: model({}, ['key'])
  };
  const Company = model({}, ['websiteKey']), Job = model({ active: true, status: 'queued' }), Draft = model({}, ['_id']);
  let time = new Date();
  const env = { CCH_RESEARCH_ENABLED: 'true', CCH_BACKGROUND_WORKER: 'cron', CCH_AUTOPILOT_MODE: 'simulation',
    CCH_AUTOPILOT_ALLOW_SEND: 'false', CCH_DISABLE_OUTBOUND_NOTIFICATIONS: 'true', SUPPORT_AI_PROVIDER: 'knowledge', ...overrides.env };
  const calls = { discovery: [], research: [], drafts: 0 };
  const workspace = {
    services: async () => [service],
    enqueueDiscovery: async (input, admin) => {
      calls.discovery.push(input);
      return Job.create({ kind: 'discovery', input, createdBy: admin });
    },
    enqueueResearch: async (companyId, admin) => {
      calls.research.push(String(companyId));
      const job = await Job.create({ kind: 'research', company: companyId, createdBy: admin });
      await Company.updateOne({ _id: companyId }, { $set: { researchJob: job._id } });
      return job;
    }
  };
  await db.Settings.create({ ...policy.DEFAULTS, ...overrides.settings });
  const options = { models: db, missionModels, Company, Job, Draft, workspace, planner, env, now: () => time,
    generateDraft: overrides.generateDraft || (async () => {
      calls.drafts++;
      return { subject: 'Fictional reviewed opportunity', body: 'A fixture draft grounded in checked website evidence.',
        evidenceIds: ['contact-evidence'], sourceUrls: ['https://fictional-business.example.com/contact'], generationMode: 'fixture-ai-draft' };
    }) };
  const controller = createController(options);
  async function start(plan = {}, requestId = 'fixture-request-00000001') {
    const value = planner.validatePlan({ ...basePlan, ...plan }, { services: [service] });
    return controller.startMission({ plan: value, fingerprint: planner.fingerprintPlan(value), requestId, confirm: true }, ADMIN);
  }
  async function company({ researched = true, ...fields } = {}) {
    const n = Company.rows.length + 1;
    return Company.create({ websiteKey: `fixture${n}.example.com`, website: `https://fixture${n}.example.com`,
      name: `Fictional Restaurant ${n}`, industry: INDUSTRIES.restaurants.label, city: CITIES.london.label,
      status: researched ? 'researched' : 'new',
      research: researched ? { checkedPages: [{ url: `https://fixture${n}.example.com` }],
        observations: [{ id: 'contact-evidence', kind: 'contact', text: 'A contact link was found.', sourceUrl: `https://fixture${n}.example.com/contact` },
          { id: 'heading-evidence', kind: 'business-description', text: 'Restaurant heading observed.', sourceUrl: `https://fixture${n}.example.com` }],
        contacts: [{ email: `public${n}@fixture.test`, status: 'public-unverified' }], opportunities: [] } : null, ...fields });
  }
  async function eligible(company) {
    return db.Contact.create({ company: company._id, email: `permitted${db.Contact.rows.length + 1}@fixture.test`, timezone: 'Europe/London',
      permission: { basis: 'requested-contact', evidence: 'FICTIONAL recipient requested the test contact.', confirmedAt: time },
      verification: { status: 'confirmed', evidence: 'FICTIONAL verified ownership for tests.', checkedAt: time } });
  }
  async function completeDiscovery(missionId, companies) {
    const m = await missionModels.Mission.findById(missionId).lean();
    assert.ok(m.discoveryJob, 'mission queued a discovery');
    await Job.updateOne({ _id: m.discoveryJob }, { $set: { status: 'completed', active: false,
      result: { companyIds: companies.map(c => c._id) } } });
  }
  return { ...options, db, controller, calls, start, company, eligible, completeDiscovery,
    advance: (ms = 86400001) => { time = new Date(+time + ms); }, now: () => time };
}

test('concurrent start retries reuse one mission and linked campaign without enabling mail', async () => {
  const f = await fixture();
  const [a, b] = await Promise.all([f.start(), f.start()]);
  assert.equal(String(a._id), String(b._id));
  assert.equal(f.missionModels.Mission.rows.length, 1);
  assert.equal(f.db.Campaign.rows.length, 1);
  assert.equal(f.db.Campaign.rows[0].status, 'draft');
  assert.equal(f.db.Settings.rows[0].paused, true);
  assert.equal(f.db.Message.rows.length, 0);
});

test('tampered preview and reused request ID with different goal are rejected without extra campaign', async () => {
  const f = await fixture(); await f.start();
  await assert.rejects(f.start({ name: 'Another goal' }), /different plan/);
  await assert.rejects(f.controller.startMission({ plan: basePlan, fingerprint: 'forged', requestId: 'fixture-request-00000002', confirm: true }, ADMIN), /changed/);
  assert.equal(f.db.Campaign.rows.length, 1);
});

test('simulation research works without Google or sending and bounded batch keeps source IDs', async () => {
  const f = await fixture(), mission = await f.start();
  const companies = await Promise.all([f.company({ researched: false }), f.company({ researched: false }), f.company({ researched: false })]);
  await f.controller.tick();
  await f.completeDiscovery(mission._id, companies);
  await f.controller.tick();
  assert.equal(f.calls.discovery.length, 1);
  assert.equal(f.calls.research.length, 2);
  assert.equal(f.missionModels.Prospect.rows.length, 2);
  assert.equal(f.db.Thread.rows.length, 0);
  assert.equal(f.db.Message.rows.length, 0);
  assert.equal(f.db.Account.rows.length, 0);
});

test('research-disabled runtime does not enqueue discovery or produce a misleading heartbeat', async () => {
  const f = await fixture({ env: { CCH_RESEARCH_ENABLED: 'false' } }); await f.start();
  assert.equal((await f.controller.tick()).skipped, 'research-disabled');
  assert.equal(f.calls.discovery.length, 0);
  assert.equal(f.missionModels.Runtime.rows.length, 0);
});

test('a paused mission stops new work and a stale state revision is rejected', async () => {
  const f = await fixture(), mission = await f.start();
  await f.controller.setState(mission._id, { status: 'paused', revision: 1, confirm: true });
  await f.controller.tick();
  assert.equal(f.calls.discovery.length, 0);
  assert.equal(f.db.Campaign.rows[0].status, 'paused');
  await assert.rejects(f.controller.setState(mission._id, { status: 'running', revision: 1, confirm: true }), /changed/);
});

test('qualified public email data creates a review draft but never permission or a thread', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company();
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  const row = f.missionModels.Prospect.rows[0];
  assert.equal(row.stage, 'needs-contact-review');
  assert.equal(row.eligible, false);
  assert.equal(f.Draft.rows.length, 1);
  assert.equal(f.Draft.rows[0].reviewRequired, true);
  assert.equal(f.db.Contact.rows.length, 0);
  assert.equal(f.db.Thread.rows.length, 0);
});

test('review mode never auto-enrolls even when contact and live policy are already eligible', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start(), c = await f.company(); await f.eligible(c);
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'ready-review');
  assert.equal(f.db.Thread.rows.length, 0);
});

test('approved-template mission enrolls an eligible contact once, using evidenced template not AI copy', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(); await f.eligible(c);
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick(); await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 1);
  const thread = f.db.Thread.rows[0];
  assert.equal(thread.firstMessage.generationMode, 'mission-approved-evidence-template');
  assert.doesNotMatch(thread.firstMessage.body, /fixture draft grounded/);
  assert.equal(f.Draft.rows.length, 1);
  assert.equal(f.db.Campaign.rows[0].policyRevision, 1);
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'enrolled');
  assert.equal(f.db.Message.rows.length, 0);
});

test('changed global policy cannot inherit an old mission approval', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(); await f.eligible(c);
  await f.db.Settings.updateOne({ key: 'global' }, { $set: { revision: 2 } });
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 0);
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'awaiting-policy');
  await f.controller.setState(mission._id, { status: 'running', revision: 1, confirm: true });
  await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 1);
  assert.equal(f.db.Campaign.rows[0].policyRevision, 2);
});

test('a pause arriving during model generation prevents draft storage and enrollment', async () => {
  let f, mission;
  f = await fixture({ generateDraft: async () => {
    await f.controller.setState(mission._id, { status: 'paused', revision: 1, confirm: true });
    return { subject: 'Discarded result', body: 'Do not store after the mission was paused.' };
  } });
  mission = await f.start(); const c = await f.company();
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.Draft.rows.length, 0);
  assert.equal(f.db.Thread.rows.length, 0);
});

test('a lease lost during draft generation prevents storage and enrollment', async () => {
  let f;
  f = await fixture({ generateDraft: async () => {
    await f.db.Lock.deleteOne({ key: 'mission-worker' });
    return { subject: 'Discarded result', body: 'The owning process lost its lease.' };
  } });
  const mission = await f.start(), c = await f.company();
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.Draft.rows.length, 0); assert.equal(f.db.Thread.rows.length, 0);
});

test('a changed template revision cannot inherit a stored mission approval', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(); await f.eligible(c);
  await f.missionModels.Mission.updateOne({ _id: mission._id }, { $set: { 'plan.templateRevision': 'old-unapproved-template' } });
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 0);
  assert.match(f.missionModels.Prospect.rows[0].needsAttention, /version changed/);
});

test('an active lease blocks another mission worker and expired lease can recover', async () => {
  const f = await fixture(); await f.start();
  await f.db.Lock.create({ key: 'mission-worker', owner: 'other-process', until: new Date(+f.now() + 60000) });
  assert.equal((await f.controller.tick()).skipped, 'another-worker');
  assert.equal(f.calls.discovery.length, 0);
  f.advance(60001); await f.controller.tick();
  assert.equal(f.calls.discovery.length, 1);
  assert.equal(f.db.Lock.rows.length, 0);
});

test('daily discovery selects unseen businesses and stops after repeated provider exhaustion', async () => {
  const f = await fixture(), mission = await f.start({ cadence: 'daily', limit: 1, maxProspects: 5 });
  const [a, b] = await Promise.all([f.company(), f.company()]);
  await f.controller.tick(); await f.completeDiscovery(mission._id, [a, b]); await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows.length, 1);
  f.advance(); await f.controller.tick(); await f.completeDiscovery(mission._id, [a, b]); await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows.length, 2);
  for (let i = 0; i < 2; i++) {
    f.advance(); await f.controller.tick(); await f.completeDiscovery(mission._id, [a, b]); await f.controller.tick();
  }
  assert.equal(f.missionModels.Mission.rows[0].discoveryExhausted, true);
  assert.match(f.missionModels.Mission.rows[0].lastError, /exhausted/);
  const before = f.calls.discovery.length; f.advance(); await f.controller.tick();
  assert.equal(f.calls.discovery.length, before);
  assert.ok(f.calls.discovery.every(c => c.limit === 20));
});

test('completed discovery replay after a crash preserves the per-job batch limit and progress', async () => {
  const f = await fixture(), mission = await f.start({ cadence: 'daily', limit: 2, maxProspects: 6 });
  const companies = [];
  for (let i = 0; i < 4; i++) companies.push(await f.company());
  await f.controller.tick(); await f.completeDiscovery(mission._id, companies);
  const update = f.missionModels.Mission.updateOne.bind(f.missionModels.Mission);
  let interrupted = false;
  f.missionModels.Mission.updateOne = async (filter, change) => {
    if (!interrupted && change.$unset?.discoveryJob) { interrupted = true; throw new Error('Fixture process stopped before clearing job.'); }
    return update(filter, change);
  };
  const first = await f.controller.tick(); assert.ok(first.error);
  assert.equal(f.missionModels.Prospect.rows.length, 2);
  assert.ok(f.missionModels.Prospect.rows.every(r => r.discoveryJob));
  await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows.length, 2);
  assert.equal(f.missionModels.Mission.rows[0].noProgressRuns, 0);
  assert.equal(f.missionModels.Mission.rows[0].discoveryJob, undefined);
});

test('owner pause cancels and unlinks discovery without consuming a retry failure on resume', async () => {
  const f = await fixture(), mission = await f.start(); await f.controller.tick();
  await f.controller.setState(mission._id, { status: 'paused', revision: 1, confirm: true });
  assert.equal(f.Job.rows[0].status, 'cancelled');
  assert.equal(f.missionModels.Mission.rows[0].discoveryJob, undefined);
  await f.controller.setState(mission._id, { status: 'running', revision: 2, confirm: true });
  await f.controller.tick();
  assert.equal(f.calls.discovery.length, 2);
  assert.equal(f.missionModels.Mission.rows[0].discoveryFailures, 0);
});

test('interrupted owner cancellation recovers its association without recording a provider failure', async () => {
  const f = await fixture(), mission = await f.start(); await f.controller.tick();
  const m = f.missionModels.Mission.rows[0];
  await f.Job.updateOne({ _id: m.discoveryJob }, { $set: { status: 'cancelled', active: false, error: 'Cancelled by mission owner.' } });
  await f.controller.tick();
  assert.equal(f.calls.discovery.length, 2);
  assert.equal(f.missionModels.Mission.rows[0].discoveryFailures, 0);
});

test('a reviewed manual enrollment appears in the mission without creating another thread', async () => {
  const f = await fixture(), mission = await f.start(), c = await f.company(), contact = await f.eligible(c);
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'ready-review');
  const actual = await f.db.Thread.create({ company: c._id, contact: contact._id, campaign: mission.campaign });
  await f.controller.tick();
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'enrolled');
  assert.equal(String(f.missionModels.Prospect.rows[0].thread), String(actual._id));
  assert.equal(f.db.Thread.rows.length, 1);
});

test('published service copy changes require a new template plan approval', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(); await f.eligible(c);
  f.workspace.services = async () => [{ ...service, shortDescription: 'A new different offer requiring review.' }];
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 0);
  assert.equal(f.missionModels.Mission.rows[0].phase, 'needs-attention');
  assert.match(f.missionModels.Mission.rows[0].lastError, /service copy/);
});

test('existing company conversation in another campaign is never duplicated', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(), contact = await f.eligible(c);
  await f.db.Thread.create({ company: c._id, contact: contact._id, campaign: 'b'.repeat(24) });
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.db.Thread.rows.length, 1);
  assert.equal(f.missionModels.Prospect.rows[0].stage, 'existing-conversation');
});

test('a paused linked campaign is not silently reactivated by the mission worker', async () => {
  const f = await fixture({ settings: { paused: false, policyConfirmed: true } });
  const mission = await f.start({ enrollmentMode: 'approved-template' }), c = await f.company(); await f.eligible(c);
  await f.db.Campaign.updateOne({ _id: mission.campaign }, { $set: { status: 'paused' } });
  await f.controller.tick(); await f.completeDiscovery(mission._id, [c]); await f.controller.tick();
  assert.equal(f.db.Campaign.rows[0].status, 'paused');
  assert.equal(f.db.Thread.rows.length, 0);
});

test('dashboard counts actual receipts and confirmed meetings, not queued attempts or duplicate events', async () => {
  const f = await fixture();
  await f.db.Message.create({ key: 'sent1', direction: 'out', state: 'sent', sentAt: f.now() });
  await f.db.Message.create({ key: 'queued1', direction: 'out', state: 'queued' });
  await f.db.Message.create({ key: 'uncertain1', direction: 'out', state: 'uncertain' });
  await f.db.Thread.create({ company: 'b'.repeat(24), booking: { status: 'confirmed', confirmedAt: f.now() } });
  await f.db.Thread.create({ company: 'c'.repeat(24), booking: { status: 'uncertain' } });
  await f.db.Event.create({ kind: 'meeting-booked' }); await f.db.Event.create({ kind: 'meeting-booked' });
  const r = await f.controller.overview();
  assert.equal(r.summary.sent, 1); assert.equal(r.summary.meetings, 1);
  assert.equal(r.readiness.liveTransportAllowed, false);
  assert.equal(r.readiness.googleConnected, false);
});

test('qualification makes evidence and its non-permission meaning explicit', () => {
  const r = qualifyProspect({ status: 'new', research: {}, name: 'Unresearched' }, basePlan);
  assert.equal(r.score, 0); assert.equal(r.qualified, false);
  assert.match(r.note, /does not establish buying intent/);
});
