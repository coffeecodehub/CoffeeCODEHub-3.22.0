'use strict';

/** Actual Mongoose/index checks against a disposable local Mongo database.
 * No website, Groq, Gmail, Calendar, SMTP, or other remote provider is called.
 * Set CCH_TEST_MONGO_URI=mongodb://127.0.0.1:<port>/ before running.
 */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const missionModels = require('../models/SalesMission');
const models = require('../models/SalesAutomation');
const Company = require('../models/SalesCompany');
const Job = require('../models/SalesResearchJob');
const Draft = require('../models/SalesDraft');
const { createController } = require('../services/salesCommandCenter');
const { createEngine } = require('../services/autopilot/engine');
const planner = require('../services/salesGoalPlanner');
const p = require('../services/autopilot/policy');
const { CITIES, INDUSTRIES } = require('../services/salesResearch');

const report = { suite: 'sales-missions-real-mongo', providers: 'In-process fictional fixtures only',
  externalMessagesSent: 0, calendarEventsCreated: 0, externalRequests: 0, checks: [], passed: false };

function uri() {
  const value = process.env.CCH_TEST_MONGO_URI || '';
  let parsed; try { parsed = new URL(value); } catch { throw new Error('Set CCH_TEST_MONGO_URI to a local MongoDB origin.'); }
  if (parsed.protocol !== 'mongodb:' || !['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname) ||
    parsed.username || parsed.password || parsed.search || parsed.hash || !['', '/'].includes(parsed.pathname)) {
    throw new Error('Only a loopback MongoDB origin without credentials, database, or query is accepted.');
  }
  return value;
}
async function check(name, fn) {
  try { await fn(); report.checks.push({ name, pass: true }); }
  catch (error) { report.checks.push({ name, pass: false, error: error.message }); }
}

async function main() {
  const databaseName = 'cch_mission_qa_' + crypto.randomBytes(10).toString('hex');
  try {
    await mongoose.connect(uri(), { dbName: databaseName, serverSelectionTimeoutMS: 5000 });
    await Promise.all([missionModels.ensureIndexes(), models.ensureIndexes(), Company.init(), Job.init(), Draft.init()]);
    const admin = new mongoose.Types.ObjectId();
    const service = { slug: 'web-development', title: 'Website Development', shortDescription: 'Responsive business websites.' };
    const env = { CCH_AUTOPILOT_MODE: 'simulation', CCH_AUTOPILOT_ALLOW_SEND: 'false', CCH_DISABLE_OUTBOUND_NOTIFICATIONS: 'true',
      CCH_BACKGROUND_WORKER: 'cron', CCH_RESEARCH_ENABLED: 'true', SUPPORT_AI_PROVIDER: 'knowledge' };
    const workspace = {
      services: async () => [service],
      enqueueDiscovery: (input, owner) => Job.create({ jobKey: 'fixture:' + crypto.randomBytes(8).toString('hex'),
        kind: 'discovery', input, createdBy: owner }),
      enqueueResearch: async () => { throw new Error('This fixture provides already researched records.'); }
    };
    const options = { models, missionModels, Company, Job, Draft, workspace, planner, env,
      generateDraft: async () => ({ subject: 'Fictional draft', body: 'Fictional website-research draft awaiting review.',
        evidenceIds: ['fixture-contact'], sourceUrls: ['https://business.fixture.example.com/contact'], generationMode: 'fixture' }) };
    const controller = createController(options);
    await models.Settings.create({ ...p.DEFAULTS });
    const plan = planner.validatePlan({ version: 1, name: 'FICTIONAL Mongo mission', goal: 'Find London restaurants for website development.',
      city: 'london', industry: 'restaurants', serviceSlug: service.slug, limit: 2, maxProspects: 2,
      cadence: 'once', minScore: 40, language: 'en', enrollmentMode: 'approved-template' }, { services: [service] });
    const request = { confirm: true, requestId: 'fixture-mongo-request-000001', plan, fingerprint: planner.fingerprintPlan(plan) };
    let mission, company;
    await check('Mission and prospect idempotency indexes exist in MongoDB', async () => {
      for (const [model, field] of [[missionModels.Mission, 'requestKey'], [missionModels.Mission, 'campaign'], [missionModels.Prospect, 'key']]) {
        const indexes = await model.collection.indexes();
        assert.ok(indexes.some(i => i.unique && i.key[field] === 1), model.modelName + ': ' + field);
      }
    });
    await check('Concurrent commit creates one durable mission and one campaign', async () => {
      const [a, b] = await Promise.all([controller.startMission(request, admin), controller.startMission(request, admin)]);
      mission = a; assert.equal(String(a._id), String(b._id));
      assert.equal(await missionModels.Mission.countDocuments(), 1);
      assert.equal(await models.Campaign.countDocuments(), 1);
      assert.equal((await models.Campaign.findById(a.campaign).lean()).status, 'draft');
    });
    await check('Independent mission processes share a real Mongo lease', async () => {
      await Promise.all([controller.tick(), createController(options).tick()]);
      assert.equal(await Job.countDocuments({ kind: 'discovery' }), 1);
      assert.equal(await models.Lock.countDocuments({ key: 'mission-worker' }), 0);
    });
    await check('Durable discovery creates one researched review draft without granting permission', async () => {
      company = await Company.create({ websiteKey: 'business.fixture.example.com', website: 'https://business.fixture.example.com',
        name: 'FICTIONAL Restaurant', city: CITIES.london.label, industry: INDUSTRIES.restaurants.label, status: 'researched',
        research: { checkedPages: [{ url: 'https://business.fixture.example.com' }],
          observations: [{ id: 'fixture-contact', kind: 'contact', text: 'Contact route observed.', sourceUrl: 'https://business.fixture.example.com/contact' },
            { id: 'fixture-heading', kind: 'business-description', text: 'Restaurant heading.', sourceUrl: 'https://business.fixture.example.com' }],
          contacts: [{ email: 'public@fixture.test', status: 'public-unverified' }] } });
      const stored = await missionModels.Mission.findById(mission._id).lean();
      await Job.updateOne({ _id: stored.discoveryJob }, { $set: { status: 'completed', active: false,
        result: { companyIds: [String(company._id), String(company._id)] } } });
      await controller.tick(); await controller.tick();
      assert.equal(await missionModels.Prospect.countDocuments(), 1);
      assert.equal(await Draft.countDocuments(), 1);
      const prospect = await missionModels.Prospect.findOne().lean();
      assert.equal(prospect.stage, 'needs-contact-review'); assert.ok(prospect.researchedAt instanceof Date);
      assert.ok(prospect.draftCreatedAt instanceof Date);
      assert.equal(await models.Contact.countDocuments(), 0); assert.equal(await models.Thread.countDocuments(), 0);
    });
    await check('Only an eligible contact plus approved matching policy can be enrolled once', async () => {
      await models.Contact.create({ company: company._id, email: 'recipient@fixture.test', timezone: 'Europe/London',
        permission: { basis: 'requested-contact', evidence: 'FICTIONAL owner-reviewed request for test communication.', confirmedAt: new Date() },
        verification: { status: 'confirmed', evidence: 'FICTIONAL reviewed ownership record.', checkedAt: new Date() } });
      await controller.tick(); assert.equal(await models.Thread.countDocuments(), 0);
      await models.Settings.updateOne({ key: 'global' }, { $set: { paused: false, policyConfirmed: true } });
      await Promise.all([controller.tick(), createController(options).tick()]); await controller.tick();
      assert.equal(await models.Thread.countDocuments(), 1);
      const thread = await models.Thread.findOne().lean();
      assert.equal(thread.firstMessage.generationMode, 'mission-approved-evidence-template');
      assert.equal(await models.Message.countDocuments(), 0);
    });
    await check('Mission pause blocks delivery even if a concurrent actor reactivates the campaign', async () => {
      const stored = await missionModels.Mission.findById(mission._id).lean();
      await controller.setState(mission._id, { confirm: true, revision: stored.revision, status: 'paused' });
      await models.Campaign.updateOne({ _id: stored.campaign }, { $set: { status: 'active', policyRevision: 1 } });
      const thread = await models.Thread.findOne().lean();
      const engine = createEngine({ models, Company, Mission: missionModels.Mission,
        env: { CCH_AUTOPILOT_MODE: 'live', CCH_AUTOPILOT_ALLOW_SEND: 'true', CCH_DISABLE_OUTBOUND_NOTIFICATIONS: 'false' } });
      await assert.rejects(engine.liveGuard(thread), /mission is paused/);
      assert.equal(await models.Message.countDocuments(), 0);
    });
    await check('Dashboard timestamps and current eligibility survive Mongoose strict schemas', async () => {
      const result = await controller.overview();
      assert.equal(result.summary.discovered, 1); assert.equal(result.summary.researched, 1);
      assert.equal(result.summary.drafts, 1); assert.equal(result.summary.enrolled, 1);
      assert.equal(result.summary.sent, 0); assert.equal(result.summary.meetings, 0);
      assert.ok(result.readiness.lastMissionTickAt);
    });
    report.passed = report.checks.every(c => c.pass);
  } finally {
    if (mongoose.connection.readyState === 1) {
      assert.equal(mongoose.connection.db.databaseName, databaseName);
      await mongoose.connection.dropDatabase(); report.temporaryDatabaseRemoved = true;
    }
    await mongoose.disconnect();
  }
}
main().catch(error => { report.error = error.message; }).finally(() => {
  console.log(JSON.stringify(report, null, 2));
  if (!report.passed) process.exitCode = 1;
});
