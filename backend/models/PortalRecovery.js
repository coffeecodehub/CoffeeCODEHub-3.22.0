const mongoose = require('mongoose');
// A recovery link is short-lived and single-use. No raw access token is stored.
const schema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true, select: false },
  emailHash: { type: String, required: true, index: true },
  applicationIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TeamApplication' }],
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  usedAt: { type: Date, default: null },
}, { timestamps: true });
module.exports = mongoose.model('PortalRecovery', schema);
