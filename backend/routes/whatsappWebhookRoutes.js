const router = require('express').Router();
const Session = require('../models/IntakeSession');
const { validSignature, verifyToken, previousStates } = require('../services/whatsappWebhook');
router.get('/', (req, res) => {
  if (req.query['hub.mode'] !== 'subscribe' || !verifyToken(req.query['hub.verify_token'], process.env.WHATSAPP_VERIFY_TOKEN)) {
    return res.status(403).send('Verification failed');
  }
  const challenge = String(req.query['hub.challenge'] || '');
  if (!/^\d{1,100}$/.test(challenge)) return res.status(400).send('Invalid challenge');
  res.status(200).type('text/plain').send(challenge);
});
router.post('/', async (req, res) => {
  if (!process.env.WHATSAPP_APP_SECRET) return res.status(503).json({ success: false });
  if (!validSignature(req.rawBody, req.headers['x-hub-signature-256'], process.env.WHATSAPP_APP_SECRET)) {
    return res.status(403).json({ success: false });
  }
  if (req.body?.object !== 'whatsapp_business_account') return res.status(200).json({ success: true });
  try {
    for (const entry of (Array.isArray(req.body.entry) ? req.body.entry : [])) {
      for (const change of (Array.isArray(entry.changes) ? entry.changes : [])) {
        const value = change.value;
        if (String(value?.metadata?.phone_number_id || '') !== process.env.WHATSAPP_PHONE_NUMBER_ID) continue;
        for (const event of (Array.isArray(value?.statuses) ? value.statuses : [])) {
          const allowed = previousStates(event.status);
          if (!allowed.length || typeof event.id !== 'string' || event.id.length > 512) continue;
          const match = [{ deliveryMessageId: event.id }];
          // The callback is attempt-specific: a late failure from an earlier retry
          // cannot overwrite the current attempt's result.
          if (/^CCH-\d{8}-[A-F0-9]{12}:[A-F0-9]{16}$/.test(event.biz_opaque_callback_data || '')) match.push({ deliveryAttemptId: event.biz_opaque_callback_data });
          const set = { deliveryStatus: event.status, deliveryMessageId: event.id, deliveryUpdatedAt: new Date(),
            deliveryError: event.status === 'failed' ? `Provider delivery failure (${Number(event.errors?.[0]?.code) || 'unspecified'}).` : '' };
          if (event.status !== 'failed') { set.fields = {}; set.messages = []; }
          await Session.findOneAndUpdate({ sessionVersion: 2, $or: match,
            deliveryRecipient: String(event.recipient_id || ''), deliveryStatus: { $in: allowed }, expiresAt: { $gt: new Date() },
          }, { $set: set });
        }
      }
    }
    res.status(200).json({ success: true });
  } catch {
    // Ask Meta to retry. Never print webhook bodies, contacts, tokens or chats.
    res.status(503).json({ success: false });
  }
});
module.exports = router;
