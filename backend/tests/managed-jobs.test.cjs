'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { runScheduled } = require('../scripts/managed-jobs');

test('managed cron runs selected queues and isolates a failed queue', async () => {
  const calls = [];
  const names = ['supportNotices', 'supportReplies', 'missions', 'research', 'ownerNotifications', 'assessments', 'sales'];
  const jobs = Object.fromEntries(names.map(name => [name, async () => {
    calls.push(name);
    if (name === 'research') throw new Error('Temporary failure');
  }]));
  const result = await runScheduled({ CCH_BACKGROUND_WORKER: 'cron', OWNER_NOTIFY_WORKER: 'cron',
    EMAIL_OUTBOX_WORKER: 'cron', CCH_AUTOPILOT_WORKER: 'cron', CCH_AUTOPILOT_MODE: 'live' }, jobs);
  assert.deepEqual(calls, names);
  assert.deepEqual(result.failures, ['research']);
});

test('simulation and paused notification transports do not run live delivery queues', async () => {
  const jobs = { supportNotices: async () => {}, supportReplies: async () => {} };
  const env = { CCH_BACKGROUND_WORKER: 'cron', CCH_RESEARCH_ENABLED: 'false',
    OWNER_NOTIFY_WORKER: 'cron', EMAIL_OUTBOX_WORKER: 'cron', CCH_DISABLE_OUTBOUND_NOTIFICATIONS: 'true',
    CCH_AUTOPILOT_WORKER: 'cron', CCH_AUTOPILOT_MODE: 'simulation' };
  assert.deepEqual(await runScheduled(env, jobs), { selected: ['supportNotices', 'supportReplies'], failures: [] });
  assert.deepEqual(await runScheduled({}, {}), { selected: [], failures: [] });
});
