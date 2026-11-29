const mongoose = require('mongoose');
// A short-lived private draft/transport receipt, NOT a CRM lead or an admin inbox.
// MongoDB TTL cleanup is asynchronous; every read also enforces expiresAt.
const schema = new mongoose.Schema({
  sessionVersion: { type: Number, default: 2, required: true },
  tokenHash: { type: String, required: true, select: false },
  language: { type: String, enum: ['en', 'roman-urdu'], default: 'en' },
  fields: { type: mongoose.Schema.Types.Mixed, default: {} },
  messages: { type: [{ role: String, content: String }], default: [] },
  privacyConsentAt: { type: Date, required: true },
  aiConsent: { type: Boolean, default: false },
  mode: { type: String, enum: ['ai', 'guided'], default: 'guided' },
  turns: { type: Number, default: 0 },
  lockUntil: Date,
  lockOwner: String,
  requestId: { type: String, index: true, unique: true, sparse: true },
  deliveryStatus: { type: String, enum: ['draft', 'unconfigured', 'processing', 'accepted', 'sent', 'delivered', 'read', 'failed', 'unknown'], default: 'draft' },
  deliveryMessageId: { type: String, index: true, sparse: true },
  deliveryAttemptId: { type: String, index: true, sparse: true },
  deliveryRecipient: String,
  deliveryError: String,
  deliveryAttempts: { type: Number, default: 0 },
  deliveryStartedAt: Date,
  deliveryUpdatedAt: Date,
  confirmedAt: Date,
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });
module.exports = mongoose.model('IntakeSession', schema);
