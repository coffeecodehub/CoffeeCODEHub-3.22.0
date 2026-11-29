'use strict';

const crypto = require('node:crypto');
const policy = require('./autopilot/policy');
const { CITIES, INDUSTRIES, buildDraft } = require('./salesResearch');
const objectId = () => crypto.randomBytes(12).toString('hex');
const id = value => {
  if (!/^[a-f0-9]{24}$/i.test(String(value || ''))) throw policy.error('Invalid mission identifier.');
  return String(value);
};

/** A transparent research-priority score, never a buying-probability or permission score. */
function qualifyProspect(company, plan) {
  const research = company?.research || {}, reasons = [];
  let score = 0;
  const add = (points, label, observation, sourceUrl) => {
    score += points;
    reasons.push({ points, label, ...(observation?.id ? { evidenceId: observation.id } : {}),
      ...(observation?.sourceUrl || sourceUrl ? { sourceUrl: observation?.sourceUrl || sourceUrl } : {}) });
  };
  const observations = Array.isArray(research.observations) ? research.observations : [];
  if (research.checkedPages?.length) add(15, 'Public website pages were successfully checked.', null, research.checkedPages[0].url);
  const description = observations.find(o => o.kind === 'business-description');
  if (description) add(10, 'A business description or heading is available as evidence.', description);
  const route = observations.find(o => ['contact', 'booking', 'commerce'].includes(o.kind));
  if (route) add(15, 'A customer action route was observed in the checked pages.', route);
  const opportunity = (research.opportunities || []).find(o => o.serviceSlug === plan.serviceSlug);
  if (opportunity) add(30, 'A research observation is relevant to the selected service; the need still requires confirmation.',
    observations.find(o => o.kind === 'contact-not-observed' || o.kind === 'booking-not-observed'));
  const industry = INDUSTRIES[plan.industry];
  const city = CITIES[plan.city];
  if (industry && String(company.industry || '').toLowerCase() === industry.label.toLowerCase()) {
    add(20, 'Stored business metadata matches the target industry.', null, /^https?:/.test(company.discoverySource || '') ? company.discoverySource : undefined);
  }
  if (city && String(company.city || '').toLowerCase() === city.label.toLowerCase()) {
    add(10, 'Stored business metadata matches the target area.', null, /^https?:/.test(company.discoverySource || '') ? company.discoverySource : undefined);
  }
  return { score: Math.min(score, 100), reasons, qualified: score >= plan.minScore,
    note: 'Research priority only. This score does not establish buying intent, contact permission, or email deliverability.' };
}

function countsFor(rows) {
  return {
    discovered: rows.length,
    researched: rows.filter(r => r.researched).length,
    qualified: rows.filter(r => r.qualified).length,
    drafts: rows.filter(r => r.draftReady).length,
    eligible: rows.filter(r => r.eligible).length,
    enrolled: rows.filter(r => r.stage === 'enrolled').length,
    needsAttention: rows.filter(r => r.needsAttention || r.lastError).length
  };
}

function createController(options = {}) {
  const { Mission, Prospect, Runtime } = options.missionModels || require('../models/SalesMission');
  const db = options.models || require('../models/SalesAutomation');
  const Company = options.Company || require('../models/SalesCompany');
  const Job = options.Job || require('../models/SalesResearchJob');
  const Draft = options.Draft || require('../models/SalesDraft');
  const workspace = options.workspace || require('./salesWorkspace');
  const planner = options.planner || require('./salesGoalPlanner');
  const generateDraft = options.generateDraft || ((company, service, settings) =>
    require('./salesDraftAI').createDraftForCompany(company, service, settings));
  const env = options.env || process.env;
  const now = options.now || (() => new Date());
  let running = false;

  async function settings() {
    return await db.Settings.findOne({ key: 'global' }).lean() || { ...policy.DEFAULTS };
  }
  async function emit(kind, detail, missionId) {
    await db.Event.create({ kind, detail: policy.text(detail, 500), data: { missionId: String(missionId) } });
  }
  async function getMission(missionId) {
    const mission = await Mission.findById(id(missionId)).lean();
    if (!mission) throw policy.error('Mission not found.', 404);
    return mission;
  }
  async function enrich(mission) {
    const rows = await Prospect.find({ mission: mission._id }).limit(100).lean();
    return { ...mission, counts: countsFor(rows), lastRunAt: mission.lastTickAt || null,
      nextRunAt: mission.nextDiscoveryAt || null };
  }
  async function ensureCampaign(mission) {
    // A preallocated campaign ID makes creation recoverable after a process crash.
    try {
      return await db.Campaign.findOneAndUpdate({ _id: mission.campaign }, { $setOnInsert: {
        name: mission.name, serviceSlug: mission.plan.serviceSlug, city: mission.plan.city,
        industry: mission.plan.industry, discoveryEnabled: false, discoveryLimit: mission.plan.limit,
        status: 'draft', createdBy: mission.createdBy, mission: mission._id
      } }, { upsert: true, returnDocument: 'after', runValidators: true });
    } catch (e) {
      if (e.code !== 11000) throw e;
      const existing = await db.Campaign.findById(mission.campaign).lean();
      if (!existing || String(existing.mission) !== String(mission._id)) throw policy.error('The linked campaign identity changed. Review this mission.', 409);
      return existing;
    }
  }
  async function preview(body) {
    return planner.previewGoal(body, { services: await workspace.services() });
  }
  async function startMission(body, admin) {
    if (body?.confirm !== true) throw policy.error('Review and confirm the mission plan first.');
    if (!/^[A-Za-z0-9_-]{16,100}$/.test(String(body.requestId || ''))) throw policy.error('A valid request ID is required.');
    const plan = planner.validatePlan(body.plan, { services: await workspace.services() });
    const fingerprint = planner.fingerprintPlan(plan);
    if (body.fingerprint !== fingerprint) throw policy.error('The mission plan changed. Preview it again before starting.', 409);
    const requestKey = policy.tokenHash(String(admin) + ':' + body.requestId);
    let mission = await Mission.findOne({ requestKey }).lean();
    if (mission && mission.fingerprint !== fingerprint) throw policy.error('This request ID already belongs to a different plan.', 409);
    if (!mission) {
      if (await Mission.countDocuments({ status: { $ne: 'completed' } }) >= 20) {
        throw policy.error('Complete an existing mission before adding another; the active workspace limit is 20.', 409);
      }
      const s = await settings();
      try {
        mission = await Mission.create({ requestKey, fingerprint, plan, name: plan.name, goal: plan.goal,
          createdBy: admin, campaign: objectId(), status: 'running', phase: 'scheduled', revision: 1,
          approvedPolicyRevision: s.revision, nextDiscoveryAt: now(), discoveryRuns: 0,
          discoveryFailures: 0, noProgressRuns: 0, discoveryExhausted: false, lastError: '' });
        mission = mission.toObject ? mission.toObject() : mission;
      } catch (e) {
        if (e.code !== 11000) throw e;
        mission = await Mission.findOne({ requestKey }).lean();
        if (!mission || mission.fingerprint !== fingerprint) throw policy.error('The mission request changed. Refresh before retrying.', 409);
      }
    }
    await ensureCampaign(mission);
    return enrich(mission);
  }
  async function setState(missionId, body) {
    const current = await getMission(missionId);
    if (body?.confirm !== true || !['running', 'paused', 'completed'].includes(body.status)) throw policy.error('Confirm a valid mission state.');
    if (!Number.isInteger(body.revision) || body.revision !== current.revision) throw policy.error('Mission changed. Refresh before updating.', 409);
    if (current.status === 'completed' && body.status !== 'completed') throw policy.error('Completed missions are final. Create a new mission to research a new goal.', 409);
    const s = await settings();
    const updated = await Mission.findOneAndUpdate({ _id: current._id, revision: body.revision }, {
      $set: { status: body.status, ...(body.status === 'running' ? { approvedPolicyRevision: s.revision, lastError: '' } : {}),
        ...(body.status === 'completed' ? { completedAt: now(), phase: 'completed' } : {}) }, $inc: { revision: 1 }
    }, { returnDocument: 'after' }).lean();
    if (!updated) throw policy.error('Mission changed in another session. Refresh before updating.', 409);
    if (body.status !== 'running') {
      await db.Campaign.updateOne({ _id: current.campaign }, { $set: { status: body.status } });
      if (current.discoveryJob) {
        const cancelled = await Job.updateOne({ _id: current.discoveryJob, active: true }, {
          $set: { status: 'cancelled', active: false, error: 'Cancelled by mission owner.', finishedAt: now() },
          $unset: { owner: 1, leaseUntil: 1 }
        });
        if (cancelled.matchedCount) {
          await Mission.updateOne({ _id: current._id, revision: updated.revision, discoveryJob: current.discoveryJob }, {
            $unset: { discoveryJob: 1 }, $set: { nextDiscoveryAt: now() }
          });
          delete updated.discoveryJob; updated.nextDiscoveryAt = now();
        }
      }
    } else {
      // Explicit owner resume permits this mission to re-evaluate its campaign.
      // A pause made directly in Auto sales is otherwise never silently undone.
      await db.Campaign.updateOne({ _id: current.campaign, status: { $in: ['paused', 'active'] } }, { $set: { status: 'draft' } });
    }
    await emit('mission-state', `Research mission ${body.status}. Live delivery still requires its separate approved policy.`, current._id);
    return enrich(updated);
  }
  async function detail(missionId) {
    const mission = await getMission(missionId);
    const rows = await Prospect.find({ mission: mission._id }).sort({ score: -1, createdAt: 1 }).limit(100).lean();
    const prospects = [];
    for (const row of rows) {
      const [company, draft] = await Promise.all([
        Company.findById(row.company).select('name website status city industry').lean(),
        Draft.findById(row.draft).select('subject body status generationMode reviewRequired language requestedLanguage fallbackReason').lean()
      ]);
      prospects.push({ ...row, company, draft });
    }
    return { mission: { ...mission, counts: countsFor(rows), lastRunAt: mission.lastTickAt || null, nextRunAt: mission.nextDiscoveryAt || null },
      prospects, campaign: await db.Campaign.findById(mission.campaign).lean() };
  }

  async function overview() {
    const periodEnd = now(), periodStart = new Date(+periodEnd - 86400000);
    const window = { $gte: periodStart, $lte: periodEnd };
    const attentionFilter = { $or: [{ needsAttention: { $exists: true, $ne: '' } }, { lastError: { $exists: true, $ne: '' } }] };
    const threadAttentionFilter = { needsAttention: { $exists: true, $ne: '' }, mode: { $ne: 'stopped' } };
    const [s, services, missions, account, runtime, review, threadReview] = await Promise.all([
      settings(), workspace.services(), Mission.find().sort({ createdAt: -1 }).limit(50).lean(),
      db.Account.findOne({ key: 'google' }).select('_id').lean(), Runtime.findOne({ key: 'worker' }).lean(),
      Prospect.find(attentionFilter).sort({ updatedAt: -1 }).limit(25).lean(),
      db.Thread.find(threadAttentionFilter).select('subject needsAttention').sort({ updatedAt: -1 }).limit(10).lean()
    ]);
    const [discovered, researched, drafts, eligible, enrolled, sent, replied, meetings, prospectAttention, threadAttention] = await Promise.all([
      Prospect.countDocuments({ createdAt: window }), Prospect.countDocuments({ researchedAt: window }),
      Prospect.countDocuments({ draftCreatedAt: window }), Prospect.countDocuments({ eligible: true }),
      Prospect.countDocuments({ enrolledAt: window }),
      db.Message.countDocuments({ direction: 'out', state: 'sent', sentAt: window }),
      db.Message.countDocuments({ direction: 'in', state: { $in: ['received', 'handled'] }, createdAt: window }),
      db.Thread.countDocuments({ 'booking.status': 'confirmed', 'booking.confirmedAt': window }),
      Prospect.countDocuments(attentionFilter), db.Thread.countDocuments(threadAttentionFilter)
    ]);
    const provider = env.SUPPORT_AI_PROVIDER || 'knowledge';
    return {
      options: { cities: Object.entries(CITIES).map(([key, value]) => ({ key, label: value.label })),
        industries: Object.entries(INDUSTRIES).map(([key, value]) => ({ key, label: value.label })),
        services: services.map(({ slug, title }) => ({ slug, title })) },
      missions: await Promise.all(missions.map(enrich)),
      summary: { periodStart, periodEnd, periodLabel: 'Last 24 hours; eligible and needs-attention are current totals',
        discovered, researched, drafts, eligible, enrolled, sent, replied, meetings, needsAttention: prospectAttention + threadAttention },
      readiness: { researchEnabled: env.CCH_RESEARCH_ENABLED !== 'false', provider,
        providerConfigured: provider === 'groq' ? Boolean(env.GROQ_API_KEY) : provider === 'knowledge',
        researchWorker: env.CCH_BACKGROUND_WORKER || 'in-process', mailWorker: env.CCH_AUTOPILOT_WORKER || 'off',
        mode: policy.runtimeMode(env), liveTransportAllowed: policy.liveEnabled(env),
        policyApproved: !!s.policyConfirmed, paused: s.paused !== false, googleConnected: !!account,
        lastMissionTickAt: runtime?.lastTickAt || null, lastMissionCompletedAt: runtime?.lastCompletedAt || null,
        lastError: runtime?.lastError || '' },
      attention: [
        ...(runtime?.lastError ? [{ kind: 'worker', message: runtime.lastError }] : []),
        ...missions.filter(m => m.lastError).map(m => ({ missionId: m._id, message: m.lastError, kind: 'mission' })),
        ...threadReview.map(t => ({ threadId: t._id, title: t.subject || 'Conversation needs review', message: t.needsAttention, kind: 'conversation' })),
        ...review.map(r => ({ missionId: r.mission, companyId: r.company, message: r.lastError || r.needsAttention, kind: 'prospect' }))
      ].slice(0, 30)
    };
  }

  async function lease(owner) {
    return !!await db.Lock.findOne({ key: 'mission-worker', owner, until: { $gt: now() } }).lean();
  }
  async function stillRunning(mission, owner) {
    if (env.CCH_RESEARCH_ENABLED === 'false' || !await lease(owner)) return false;
    return !!await Mission.findOne({ _id: mission._id, status: 'running', revision: mission.revision }).lean();
  }
  async function markProspect(prospect, fields) {
    await Prospect.updateOne({ _id: prospect._id }, { $set: { ...fields, lastEvaluatedAt: now() } });
  }
  async function syncDiscovery(mission, owner) {
    let count = await Prospect.countDocuments({ mission: mission._id });
    if (mission.discoveryJob) {
      const job = await Job.findById(mission.discoveryJob).lean();
      if (job?.status === 'completed') {
        // Admission provenance survives a crash before clearing discoveryJob.
        // Replaying the completed job cannot admit a second batch or call the
        // already admitted first batch an empty provider result.
        const previouslyAdmitted = await Prospect.countDocuments({ mission: mission._id, discoveryJob: job._id });
        let added = 0;
        for (const cid of [...new Set((job.result?.companyIds || []).map(String))]) {
          if (previouslyAdmitted + added >= mission.plan.limit || count + added >= mission.plan.maxProspects || !await stillRunning(mission, owner)) break;
          if (!/^[a-f0-9]{24}$/i.test(cid) || await Prospect.findOne({ key: `${mission._id}:${cid}` }).lean()) continue;
          try {
            await Prospect.create({ key: `${mission._id}:${cid}`, mission: mission._id, company: cid, discoveryJob: job._id, draft: objectId(),
              stage: 'discovered', score: 0, reasons: [], qualified: false, eligible: false, researched: false,
              draftReady: false, needsAttention: '', lastError: '' });
            added++;
          } catch (e) { if (e.code !== 11000) throw e; }
        }
        if (!await stillRunning(mission, owner)) return;
        const totalAdmitted = previouslyAdmitted + added;
        const noProgress = totalAdmitted ? 0 : (mission.noProgressRuns || 0) + 1;
        const exhausted = mission.plan.cadence === 'once' || count + added >= mission.plan.maxProspects || noProgress >= 2;
        const changes = { noProgressRuns: noProgress, discoveryExhausted: exhausted, phase: exhausted ? 'preparing-prospects' : 'researching',
          lastError: noProgress >= 2 ? 'Discovery returned no new businesses twice. This provider sample is exhausted; review the results or create a different target mission.' :
            !totalAdmitted && mission.plan.cadence === 'once' ? 'No new businesses were returned for this bounded target sample. Try another supported area or import reviewed public URLs in Research.' : '',
          nextDiscoveryAt: exhausted ? null : new Date(+now() + 86400000) };
        await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision, discoveryJob: mission.discoveryJob },
          { $set: changes, $unset: { discoveryJob: 1 } });
        Object.assign(mission, changes); delete mission.discoveryJob;
      } else if (job?.status === 'cancelled' && job.error === 'Cancelled by mission owner.') {
        // Recover an owner pause whose process stopped after cancelling the job
        // but before unlinking it. Intentional cancellation is not a failure.
        await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, {
          $unset: { discoveryJob: 1 }, $set: { nextDiscoveryAt: now(), lastError: '', phase: 'scheduled' }
        });
        delete mission.discoveryJob; mission.nextDiscoveryAt = now();
      } else if (!job || ['failed', 'cancelled'].includes(job.status)) {
        const failures = (mission.discoveryFailures || 0) + 1;
        const exhausted = failures >= 3;
        const changes = { discoveryFailures: failures, discoveryExhausted: exhausted,
          phase: exhausted ? 'needs-attention' : 'discovery-retry',
          nextDiscoveryAt: exhausted ? null : new Date(+now() + 15 * 60000),
          lastError: exhausted ? 'Discovery failed three times. Review the Research job errors and start a new target mission when resolved.' :
            'Discovery did not complete. A bounded retry is scheduled in 15 minutes; no leads were fabricated.' };
        await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, { $set: changes, $unset: { discoveryJob: 1 } });
        Object.assign(mission, changes); delete mission.discoveryJob;
      }
    }
    count = await Prospect.countDocuments({ mission: mission._id });
    if (mission.discoveryJob || mission.discoveryExhausted || count >= mission.plan.maxProspects ||
      mission.nextDiscoveryAt && +new Date(mission.nextDiscoveryAt) > +now() || !await stillRunning(mission, owner)) return;
    try {
      // A larger bounded sample permits later daily batches to pick unseen domains.
      // Each mission still admits at most plan.limit new records per discovery cycle.
      const job = await workspace.enqueueDiscovery({ city: mission.plan.city, industry: mission.plan.industry,
        limit: mission.plan.cadence === 'daily' ? 20 : Math.min(mission.plan.limit, mission.plan.maxProspects - count), confirm: true }, mission.createdBy);
      if (!job?._id) throw new Error('Discovery job was not recorded.');
      if (!await stillRunning(mission, owner)) {
        await Job.updateOne({ _id: job._id, active: true }, { $set: { status: 'cancelled', active: false, finishedAt: now() } });
        return;
      }
      await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, {
        $set: { discoveryJob: job._id, lastDiscoveryAt: now(), nextDiscoveryAt: new Date(+now() + 86400000), phase: 'discovering', lastError: '' },
        $inc: { discoveryRuns: 1 }
      });
    } catch (e) {
      const throttled = [409, 429].includes(e.status);
      await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, { $set: {
        nextDiscoveryAt: new Date(+now() + (throttled ? 60000 : 15 * 60000)), phase: 'discovery-retry',
        lastError: throttled ? 'Another research discovery is active. This mission will retry after the shared provider limit.' :
          'Discovery could not be queued. Check Research jobs and database availability; no message was sent.'
      } });
    }
  }

  async function prepareProspect(mission, prospect, service, owner, budget) {
    const company = await Company.findById(prospect.company).lean();
    if (!company || company.status === 'do-not-contact') {
      await markProspect(prospect, { stage: 'excluded', eligible: false, qualified: false,
        needsAttention: '', lastError: '' }); return;
    }
    if (!company.research?.checkedPages?.length || company.status !== 'researched') {
      if (company.status === 'research-failed') {
        await markProspect(prospect, { stage: 'research-failed', eligible: false,
          needsAttention: 'Website research failed. Review the Research tab and retry that business when resolved.', lastError: '' }); return;
      }
      if (!company.researchJob && await stillRunning(mission, owner)) await workspace.enqueueResearch(company._id, mission.createdBy);
      await markProspect(prospect, { stage: 'researching', eligible: false, needsAttention: '', lastError: '' }); return;
    }
    const qualification = qualifyProspect(company, mission.plan);
    const contacts = await db.Contact.find({ company: company._id }).sort({ createdAt: 1 }).limit(10).lean();
    const contact = contacts.find(c => !policy.eligible(c, company, now()));
    const base = { researched: true, ...(prospect.researched ? {} : { researchedAt: now() }), score: qualification.score,
      reasons: qualification.reasons, qualified: qualification.qualified, eligible: !!contact,
      ...(contact ? { contact: contact._id } : {}), lastError: '' };
    if (!qualification.qualified) {
      await markProspect(prospect, { ...base, stage: 'below-threshold', needsAttention: 'Research score is below this mission threshold; no automatic enrollment.' }); return;
    }
    let draft = await Draft.findById(prospect.draft).lean();
    if (!draft && budget.drafts > 0 && await stillRunning(mission, owner)) {
      budget.drafts--;
      try {
        const value = await generateDraft(company, service, { language: mission.plan.language });
        if (!await stillRunning(mission, owner)) return;
        if (!value || typeof value.subject !== 'string' || typeof value.body !== 'string' ||
          !value.subject.trim() || /[\r\n]/.test(value.subject) || !value.body.trim() || value.subject.length > 180 || value.body.length > 5000) {
          throw new Error('Draft did not meet the stored text contract.');
        }
        draft = await Draft.findOneAndUpdate({ _id: prospect.draft }, { $setOnInsert: {
          company: company._id, subject: value.subject, body: value.body, serviceSlug: service.slug,
          evidenceIds: value.evidenceIds || [], sourceUrls: value.sourceUrls || [], generationMode: value.generationMode || 'evidence-template',
          language: value.language || mission.plan.language, requestedLanguage: value.requestedLanguage || mission.plan.language,
          fallbackReason: value.fallbackReason || '',
          status: 'draft', revision: 1, reviewRequired: true, sendingEnabled: false, createdBy: mission.createdBy
        } }, { upsert: true, returnDocument: 'after', runValidators: true }).lean();
        base.draftCreatedAt = now();
      } catch (e) {
        await markProspect(prospect, { ...base, stage: 'draft-failed', needsAttention: 'A draft could not be prepared. Review this business before any outreach.',
          lastError: 'Draft preparation failed; no email was queued or sent.' }); return;
      }
    }
    if (!draft) { await markProspect(prospect, { ...base, stage: 'draft-pending', needsAttention: '' }); return; }
    base.draftReady = true;
    const existingThread = await db.Thread.findOne({ company: company._id }).lean();
    if (existingThread) {
      const own = String(existingThread.campaign) === String(mission.campaign);
      await markProspect(prospect, { ...base, thread: existingThread._id, stage: own ? 'enrolled' : 'existing-conversation',
        ...(own && !prospect.enrolledAt ? { enrolledAt: existingThread.createdAt || now() } : {}),
        needsAttention: own ? '' : 'This business already has a conversation in another campaign. No duplicate outreach is allowed.' });
      return;
    }
    if (!contact) {
      await markProspect(prospect, { ...base, stage: 'needs-contact-review', needsAttention:
        'A verified contact with recorded permission is needed. Publicly discovered email addresses remain unapproved.' }); return;
    }
    if (mission.plan.enrollmentMode !== 'approved-template') {
      await markProspect(prospect, { ...base, stage: 'ready-review', needsAttention:
        'Review the draft in Draft review, then preview and enroll the eligible contact in Auto sales.' }); return;
    }
    try {
      const approvedPlan = planner.validatePlan(mission.plan, { services: [service] });
      if (planner.fingerprintPlan(approvedPlan) !== mission.fingerprint) throw new Error('Mission plan identity changed.');
    } catch (e) {
      await markProspect(prospect, { ...base, stage: 'awaiting-policy', needsAttention:
        'The approved template or plan version changed. Preview and start a new mission before automatic enrollment.' });
      await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, {
        $set: { phase: 'needs-attention', lastError: 'The approved template, service copy, or mission plan changed. A new reviewed plan is required for automatic enrollment.' }
      }); return;
    }
    const s = await settings();
    if (s.paused || !s.policyConfirmed || s.revision !== mission.approvedPolicyRevision) {
      await markProspect(prospect, { ...base, stage: 'awaiting-policy', needsAttention:
        'Automatic enrollment is waiting for an active matching policy. Review Business rules, then resume this mission if the policy revision changed.' }); return;
    }
    if (!await stillRunning(mission, owner)) return;
    // This branch deliberately uses the deterministic evidenced template. AI copy
    // remains a reviewable draft and cannot silently inherit template permission.
    const template = buildDraft(company, service);
    const firstMessage = { ...template, generationMode: 'mission-approved-evidence-template',
      approvedBy: mission.createdBy, approvedAt: mission.createdAt, mission: String(mission._id),
      templateRevision: mission.plan.templateRevision,
      fingerprint: policy.tokenHash(JSON.stringify({ subject: template.subject, body: template.body, serviceSlug: service.slug })) };
    const campaign = await db.Campaign.findById(mission.campaign).lean();
    if (!campaign || !['draft', 'active'].includes(campaign.status)) {
      await markProspect(prospect, { ...base, stage: 'awaiting-policy', needsAttention:
        'The linked campaign is paused or completed. Resume the intended workflow explicitly before enrollment.' }); return;
    }
    await db.Campaign.updateOne({ _id: mission.campaign, status: 'draft' }, {
      $set: { status: 'active', policyRevision: s.revision }
    });
    if (!await stillRunning(mission, owner)) return;
    const freshSettings = await settings();
    const [freshContact, freshCompany] = await Promise.all([db.Contact.findById(contact._id).lean(), Company.findById(company._id).lean()]);
    if (freshSettings.paused || !freshSettings.policyConfirmed || freshSettings.revision !== mission.approvedPolicyRevision ||
      policy.eligible(freshContact, freshCompany, now())) return;
    let thread = await db.Thread.findOne({ company: company._id }).lean();
    if (!thread) {
      try {
        thread = await db.Thread.create({ company: company._id, contact: contact._id, campaign: mission.campaign,
          mode: 'auto', stage: 'enrolled', subject: firstMessage.subject, firstMessage });
      } catch (e) {
        if (e.code !== 11000) throw e;
        thread = await db.Thread.findOne({ company: company._id }).lean();
      }
    }
    if (!thread) return;
    const own = String(thread.campaign) === String(mission.campaign);
    await markProspect(prospect, { ...base, thread: thread._id, stage: own ? 'enrolled' : 'existing-conversation',
      ...(own && !prospect.enrolledAt ? { enrolledAt: now() } : {}), needsAttention: own ? '' :
        'This business already has a conversation in another campaign. Review that conversation; no duplicate was created.' });
  }

  async function tick() {
    if (running) return { skipped: 'busy', processed: 0 };
    if (env.CCH_RESEARCH_ENABLED === 'false') return { skipped: 'research-disabled', processed: 0 };
    running = true;
    const owner = crypto.randomBytes(16).toString('hex');
    let acquired = false, heartbeat, processed = 0;
    try {
      try {
        const lock = await db.Lock.findOneAndUpdate({ key: 'mission-worker', $or: [{ until: { $lt: now() } }, { until: null }] },
          { $set: { owner, until: new Date(+now() + 120000) } }, { upsert: true, returnDocument: 'after' }).lean();
        acquired = lock?.owner === owner;
      } catch (e) { if (e.code !== 11000) throw e; }
      if (!acquired) return { skipped: 'another-worker', processed: 0 };
      heartbeat = setInterval(() => db.Lock.updateOne({ key: 'mission-worker', owner }, {
        $set: { until: new Date(+now() + 120000) }
      }).catch(() => {}), 30000);
      heartbeat.unref?.();
      await Runtime.findOneAndUpdate({ key: 'worker' }, { $set: { lastTickAt: now(), lastError: '' } }, { upsert: true });
      const missions = await Mission.find({ status: 'running' }).sort({ lastTickAt: 1, createdAt: 1 }).limit(3).lean();
      const services = await workspace.services();
      const budget = { drafts: 2 }, deadline = Date.now() + 45000;
      for (const mission of missions) {
        if (Date.now() > deadline || !await stillRunning(mission, owner)) break;
        await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision }, { $set: { lastTickAt: now() } });
        const service = services.find(s => s.slug === mission.plan.serviceSlug);
        if (!service) {
          await Mission.updateOne({ _id: mission._id }, { $set: { phase: 'needs-attention', lastError: 'The selected service is no longer published. Pause this mission and review the goal.' } });
          await db.Campaign.updateOne({ _id: mission.campaign }, { $set: { status: 'paused' } });
          continue;
        }
        await ensureCampaign(mission);
        await syncDiscovery(mission, owner);
        const rows = await Prospect.find({ mission: mission._id }).sort({ lastEvaluatedAt: 1, createdAt: 1 }).limit(5).lean();
        for (const row of rows) {
          if (Date.now() > deadline || !await stillRunning(mission, owner)) break;
          try { await prepareProspect(mission, row, service, owner, budget); }
          catch (e) { await markProspect(row, { stage: 'needs-attention', lastError: 'Prospect preparation failed. Review the Research and Auto sales records; no automatic retry of an external delivery occurred.' }); }
          processed++;
        }
        const all = await Prospect.find({ mission: mission._id }).limit(100).lean();
        const pending = all.some(r => ['discovered', 'researching', 'draft-pending'].includes(r.stage));
        if (mission.discoveryExhausted && !pending && await stillRunning(mission, owner)) {
          await Mission.updateOne({ _id: mission._id, status: 'running', revision: mission.revision, phase: { $ne: 'needs-attention' } }, { $set: { phase: 'monitoring' } });
        }
      }
      await Runtime.updateOne({ key: 'worker' }, { $set: { lastCompletedAt: now(), evaluated: processed, lastError: '' } });
      return { processed, externalMessagesSent: 0, calendarEventsCreated: 0 };
    } catch (e) {
      try {
        await Runtime.findOneAndUpdate({ key: 'worker' }, { $set: { lastError: 'Mission worker could not complete. Check database availability and Research jobs.' } }, { upsert: true });
      } catch { /* Preserve the original failure when the database is unavailable. */ }
      return { processed, error: 'Mission worker could not complete.' };
    } finally {
      if (heartbeat) clearInterval(heartbeat);
      if (acquired) await db.Lock.deleteOne({ key: 'mission-worker', owner }).catch(() => {});
      running = false;
    }
  }
  return { preview, startMission, setState, detail, overview, tick, qualifyProspect };
}

let controller, timer;
function getController() { return controller || (controller = createController()); }
function kick() {
  if (process.env.CCH_RESEARCH_ENABLED === 'false' || process.env.CCH_BACKGROUND_WORKER === 'cron') return;
  setImmediate(() => getController().tick().catch(() => {}));
}
function start() {
  if (timer || process.env.CCH_RESEARCH_ENABLED === 'false' || process.env.CCH_BACKGROUND_WORKER === 'cron') return;
  timer = setInterval(kick, 60000); timer.unref?.(); kick();
}
function stop() { if (timer) clearInterval(timer); timer = null; }
module.exports = { createController, getController, qualifyProspect, countsFor, start, stop, kick };
