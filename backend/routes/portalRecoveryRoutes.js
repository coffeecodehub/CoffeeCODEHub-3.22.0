const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const crypto = require('node:crypto');
const Recovery = require('../models/PortalRecovery');
const Application = require('../models/TeamApplication');
const { createAccess, hashToken } = require('../services/candidateAccess');
const { emailConfigured } = require('../services/emailService');
const { enqueuePortalRecovery } = require('../services/emailOutbox');
const { validEmail } = require('../utils/validation');
const limit = rateLimit({ windowMs: 60 * 60 * 1000, max: 8, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many recovery attempts. Try again later or use your saved private link.' } });
const generic = { success: true, message: 'If this email has an application, a private recovery link will be sent. Check your inbox and spam folder. The link expires in 20 minutes.' };
router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); res.set('Referrer-Policy', 'no-referrer'); next(); });
router.post('/recover', limit, async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!validEmail(email)) return res.status(400).json({ success: false, message: 'Enter the email used for your application.' });
  // Configuration status is public; application existence never is.
  if (!emailConfigured()) return res.status(503).json({ success: false, message: 'Email recovery is not configured yet. Use the private link you saved or contact CoffeeCODEHub for access.' });
  const started = Date.now();
  try {
    const emailHash = hashToken(email);
    const recent = await Recovery.exists({ emailHash, createdAt: { $gt: new Date(Date.now() - 90000) } });
    if (!recent) {
      const apps = await Application.find({ email }).select('_id').sort({ createdAt: -1 }).limit(10).lean();
      if (apps.length) {
        const token = crypto.randomBytes(32).toString('hex');
        const record = await Recovery.create({ emailHash, tokenHash: hashToken(token), applicationIds: apps.map(a => a._id), expiresAt: new Date(Date.now() + 20 * 60000) });
        const base = (process.env.FRONTEND_URL || process.env.CLIENT_URL?.split(',')[0] || 'http://localhost:3000').trim();
        const url = new URL('/application', base); url.hash = `recovery=${token}`;
        try { await enqueuePortalRecovery(record, email, url.href); }
        catch (e) { await Recovery.deleteOne({ _id: record._id }); console.warn('Portal recovery mail could not be queued.'); }
      }
    }
  } catch (e) { console.warn('Portal recovery request could not be completed.'); }
  // Equal response body/status, minimum response time; never return IDs/tokens from an email lookup.
  await new Promise(resolve => setTimeout(resolve, Math.max(0, 700 - (Date.now() - started))));
  res.status(202).json(generic);
});
router.post('/redeem', limit, async (req, res) => {
  try {
    const token = typeof req.body.token === 'string' ? req.body.token : '';
    if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ success: false, message: 'Invalid recovery link. Request a new link.' });
    // An email security scanner GET cannot consume the link; redemption requires explicit POST.
    const record = await Recovery.findOneAndUpdate({ tokenHash: hashToken(token), usedAt: null, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } }, { returnDocument:'after' });
    if (!record) return res.status(410).json({ success: false, message: 'This recovery link has expired or has already been used. Request a new one.' });
    const applications = [];
    for (const id of record.applicationIds) {
      const access = createAccess();
      const app = await Application.findByIdAndUpdate(id, { $set: { accessTokenHash: access.hash, accessTokenExpiresAt: access.expiresAt } }, { returnDocument:'after' }).select('fullName desiredRole createdAt');
      if (app) applications.push({ id: String(app._id), fullName: app.fullName, desiredRole: app.desiredRole, createdAt: app.createdAt, accessToken: access.token });
    }
    res.json({ success: true, data: applications });
  } catch (e) { res.status(500).json({ success: false, message: 'Recovery could not finish. Request a new recovery email and try again.' }); }
});
module.exports = router;
