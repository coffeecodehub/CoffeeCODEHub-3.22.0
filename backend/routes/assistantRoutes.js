const router = require('express').Router();
const crypto = require('node:crypto');
const rateLimit = require('express-rate-limit');
const Session = require('../models/IntakeSession');
const { FIELDS, nextField, question, aiConfigured, validateInquiry } = require('../services/intakeService');
const {converse,welcome}=require('../services/assistantChat');
const {publicKnowledge}=require('../services/assistantKnowledge');
const { hashToken } = require('../services/candidateAccess');
const { whatsappConfig } = require('../services/whatsappService');
const { CONFIRMED, receipt, recoverInterrupted, deliver } = require('../services/assistantDelivery');
const { validId, fail } = require('../utils/validation');

const limit = rateLimit({ windowMs: 60 * 60 * 1000, max: 150, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many assistant requests. Please try again later.' } });
const createLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 6, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many inquiry sessions. Please resume an existing chat or try later.' } });
const handle = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (error) { res.status(error.status || 500).json({ success: false, message: error.status ? error.message :
    'The assistant could not confirm this operation. Reopen the chat to check its status before trying again.' }); }
};
router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); res.set('Referrer-Policy', 'no-referrer'); next(); });
const view = s => ({ id: String(s._id), language: s.language, fields: s.fields || {}, messages: s.messages || [],
  mode: s.mode, complete: !!s.confirmedAt || !nextField(s.fields), nextField: nextField(s.fields)?.key || '' });
function sessionFilter(req) {
  const token = String(req.headers['x-assistant-token'] || '');
  if (!validId(req.params.id) || !/^[a-f0-9]{64}$/i.test(token)) fail('This chat has expired. Start a new inquiry.', 401);
  return { _id: req.params.id, sessionVersion: 2, tokenHash: hashToken(token), expiresAt: { $gt: new Date() } };
}
async function findSession(req) {
  const s = await Session.findOne(sessionFilter(req));
  if (!s) fail('This chat has expired. Start a new inquiry.', 401);
  return recoverInterrupted(s);
}
async function lockSession(req) {
  const s = await Session.findOneAndUpdate({ ...sessionFilter(req),
    $or: [{ lockUntil: { $exists: false } }, { lockUntil: null }, { lockUntil: { $lt: new Date() } }],
  }, { $set: { lockUntil: new Date(Date.now() + 45000), lockOwner: crypto.randomBytes(16).toString('hex') } }, { returnDocument:'after' });
  if (!s) fail('This chat is busy or expired. Reopen it to check the result.', 409);
  return s;
}
async function unlock(s) { await Session.updateOne({ _id: s._id, lockOwner: s.lockOwner }, { $unset: { lockUntil: 1, lockOwner: 1 } }); }

router.get('/config', handle(async (req, res) => res.json({ success: true, data: {
  mode: aiConfigured() ? 'ai' : 'guided', whatsappReady: whatsappConfig().ready,
  recipient: whatsappConfig().recipient, deliveryTracking: !!(process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN),
  fields: FIELDS.map(({ key, label, max, required }) => ({ key, label, max, required })),
} })));
router.post('/sessions', createLimit, handle(async (req, res) => {
  if (req.body.privacyConsent !== true) fail('Please agree to the inquiry privacy notice before starting.', 400);
  const token = crypto.randomBytes(32).toString('hex');
  const language = req.body.language === 'roman-urdu' ? 'roman-urdu' : 'en';
  const ai = aiConfigured() && req.body.aiConsent === true;
  const s = await Session.create({ sessionVersion: 2, tokenHash: hashToken(token), language, fields: {},
    messages: [{ role: 'assistant', content: welcome(language) }], mode: ai ? 'ai' : 'guided',
    aiConsent: ai, privacyConsentAt: new Date(), expiresAt: new Date(Date.now() + 86400000) });
  res.status(201).json({ success: true, data: view(s), accessToken: token });
}));
router.get('/sessions/:id', limit, handle(async (req, res) => {
  const s = await findSession(req);
  res.json({ success: true, data: view(s), receipt: receipt(s) });
}));
router.post('/sessions/:id/message', limit, handle(async (req, res) => {
  const s = await lockSession(req);
  try {
    if (s.confirmedAt) fail('This inquiry is already confirmed. Check its WhatsApp status before starting another.', 409);
    if (s.turns >= 60) fail('Chat limit reached. Start a new inquiry.', 429);
    const result = await converse(s.fields, req.body.message, s.language, { useAI: s.aiConsent === true && aiConfigured(), history: s.messages || [], knowledge: await publicKnowledge() });
    s.fields = result.fields; s.mode = result.mode; s.turns = (s.turns || 0) + 1;
    s.messages = [...(s.messages || []), { role: 'user', content: req.body.message }, { role: 'assistant', content: result.reply }].slice(-72);
    await s.save(); res.json({ success: true, data: view(s) });
  } finally { await unlock(s); }
}));
router.post('/sessions/:id/submit', limit, handle(async (req, res) => {
  const locked = await lockSession(req);
  try {
    let s = await recoverInterrupted(locked);
    if (!CONFIRMED.has(s.deliveryStatus) && !['unknown', 'processing'].includes(s.deliveryStatus)) {
      if (req.body.consent !== true) fail('Confirm that these details may be sent to CoffeeCODEHub on WhatsApp.', 400);
      if (s.confirmedAt && req.body.retry !== true) fail('Check the existing delivery status; retry explicitly only after a confirmed failure.', 409);
      const fields = validateInquiry(req.body.fields || s.fields);
      s = await deliver(s, fields);
    }
    const status = s.deliveryStatus;
    const success = CONFIRMED.has(status) || status === 'processing';
    const code = success ? 202 : status === 'unconfigured' ? 503 : status === 'unknown' ? 409 : 502;
    res.status(code).json({ success, data: view(s), receipt: receipt(s), message: receipt(s)?.message });
  } finally { await unlock(locked); }
}));
// Deliberately no admin/list/export/retry routes: AI inquiries go to WhatsApp,
// not to Lead, FormSubmission, the dashboard, or an admin-panel inbox.
module.exports = router;
