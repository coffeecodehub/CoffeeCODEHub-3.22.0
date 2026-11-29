'use strict';

// One bounded pass for installations where the host schedules background work.
// The existing queues keep their own database leases and delivery rules.
async function runScheduled(env, jobs) {
  const selected = [];
  if (env.CCH_BACKGROUND_WORKER === 'cron') {
    selected.push('supportNotices', 'supportReplies');
    if (env.CCH_RESEARCH_ENABLED !== 'false') selected.push('missions', 'research');
  }
  if (env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS !== 'true') {
    if (env.OWNER_NOTIFY_WORKER === 'cron') selected.push('ownerNotifications');
    if (env.EMAIL_OUTBOX_WORKER === 'cron') selected.push('assessments');
  }
  if (env.CCH_AUTOPILOT_WORKER === 'cron' && env.CCH_AUTOPILOT_MODE === 'live') {
    selected.push('sales');
  }

  const failures = [];
  for (const name of selected) {
    try {
      await jobs[name]();
    } catch (error) {
      // Do not print provider payloads or credentials in the job log.
      failures.push(name);
    }
  }
  return { selected, failures };
}

async function main() {
  require('../config/env');
  const mongoose = require('mongoose');
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    const report = await runScheduled(process.env, {
      supportNotices: () => require('../services/supportNotices').processSupportNotices({ limit: 10 }),
      supportReplies: () => require('../services/supportReplyQueue').processReplies({ limit: 3 }),
      missions: async () => {
        await require('../models/SalesMission').ensureIndexes();
        await require('../models/SalesAutomation').Lock.init();
        const report = await require('../services/salesCommandCenter').getController().tick();
        if (report.error) throw new Error('Mission worker failed');
      },
      research: () => require('../services/salesResearchWorker').processOne(),
      ownerNotifications: () => require('../services/ownerNotifications').processNotifications({ limit: 20 }),
      assessments: async () => {
        const outbox = require('../services/emailOutbox');
        for (let i = 0; i < 10; i++) await outbox.tick();
      },
      sales: async () => {
        await require('../models/SalesAutomation').ensureIndexes();
        const result = await require('../services/autopilot/engine').getEngine().tick();
        if (result.error) throw new Error('Sales worker failed');
      }
    });
    console.log(JSON.stringify(report));
    if (report.failures.length) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

module.exports = { runScheduled };
if (require.main === module) main().catch(() => {
  console.error('Scheduled jobs could not start. Check the API environment and MongoDB connection.');
  process.exitCode = 1;
});
