'use strict';

const mongoose = require('mongoose');
const { Schema } = mongoose;
const O = Schema.Types.ObjectId;

// A mission is an owner-reviewed research/enrollment plan. It never stores API
// credentials or turns on the independent live-mail transport policy.
const missionSchema = new Schema({
  requestKey: { type: String, required: true, unique: true },
  fingerprint: { type: String, required: true },
  name: { type: String, required: true, maxlength: 120 },
  goal: { type: String, maxlength: 1200 },
  plan: { type: Schema.Types.Mixed, required: true },
  createdBy: { type: O, ref: 'Admin', required: true },
  campaign: { type: O, ref: 'SalesAutomationCampaign', required: true, unique: true },
  status: { type: String, enum: ['running', 'paused', 'completed'], default: 'running', index: true },
  phase: { type: String, default: 'scheduled' },
  revision: { type: Number, default: 1 },
  approvedPolicyRevision: Number,
  discoveryJob: { type: O, ref: 'SalesResearchJob' },
  discoveryRuns: { type: Number, default: 0 },
  discoveryFailures: { type: Number, default: 0 },
  noProgressRuns: { type: Number, default: 0 },
  discoveryExhausted: { type: Boolean, default: false },
  lastDiscoveryAt: Date,
  nextDiscoveryAt: Date,
  lastTickAt: Date,
  lastError: { type: String, default: '', maxlength: 500 },
  completedAt: Date
}, { timestamps: true, strict: true });

const prospectSchema = new Schema({
  key: { type: String, required: true, unique: true },
  mission: { type: O, ref: 'SalesMission', required: true, index: true },
  company: { type: O, ref: 'SalesCompany', required: true },
  discoveryJob: { type: O, ref: 'SalesResearchJob' },
  draft: { type: O, ref: 'SalesDraft', required: true },
  contact: { type: O, ref: 'SalesAutomationContact' },
  thread: { type: O, ref: 'SalesAutomationThread' },
  stage: { type: String, default: 'discovered' },
  score: { type: Number, default: 0 },
  reasons: [Schema.Types.Mixed],
  qualified: { type: Boolean, default: false },
  eligible: { type: Boolean, default: false },
  researched: { type: Boolean, default: false },
  researchedAt: Date,
  draftReady: { type: Boolean, default: false },
  draftCreatedAt: Date,
  enrolledAt: Date,
  needsAttention: { type: String, default: '', maxlength: 500 },
  lastError: { type: String, default: '', maxlength: 500 },
  lastEvaluatedAt: Date
}, { timestamps: true, strict: true });
prospectSchema.index({ mission: 1, company: 1 }, { unique: true });

const runtimeSchema = new Schema({
  key: { type: String, unique: true, required: true },
  lastTickAt: Date,
  lastCompletedAt: Date,
  lastError: { type: String, default: '', maxlength: 500 },
  evaluated: { type: Number, default: 0 }
}, { timestamps: true, strict: true });

const Mission = mongoose.models.SalesMission || mongoose.model('SalesMission', missionSchema);
const Prospect = mongoose.models.SalesMissionProspect || mongoose.model('SalesMissionProspect', prospectSchema);
const Runtime = mongoose.models.SalesMissionRuntime || mongoose.model('SalesMissionRuntime', runtimeSchema);
async function ensureIndexes() {
  await Promise.all([Mission.init(), Prospect.init(), Runtime.init()]);
}
module.exports = { Mission, Prospect, Runtime, ensureIndexes };
