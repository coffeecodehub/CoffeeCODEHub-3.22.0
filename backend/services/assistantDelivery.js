const crypto = require('node:crypto');
const Session = require('../models/IntakeSession');
const { whatsappConfig, sendInquiry, manualLink } = require('./whatsappService');
const CONFIRMED = new Set(['accepted', 'sent', 'delivered', 'read']);

function transportRecord(session) {
  const fields = session.fields || {};
  return { ...fields, requestId: session.requestId, callbackData: session.deliveryAttemptId, formData: {
    city: fields.city, referenceLinks: fields.referenceLinks,
    contactPreference: fields.contactPreference,
  } };
}

function receipt(session) {
  const status = session.deliveryStatus || 'draft';
  if (status === 'draft') return null;
  const messages = {
    unconfigured: 'Automatic WhatsApp delivery is not configured on this website yet. Nothing has been sent. You can use the manual WhatsApp option below.',
    processing: 'Your confirmed details are being submitted directly to WhatsApp. No admin-panel lead is created.',
    accepted: 'WhatsApp accepted your details for CoffeeCODEHub. Delivery is awaiting confirmation. No admin-panel lead was created.',
    sent: 'WhatsApp reports that the message was sent. Delivery to the recipient is not confirmed yet.',
    delivered: 'WhatsApp confirmed that your project details reached CoffeeCODEHub.',
    read: 'WhatsApp confirmed that CoffeeCODEHub read your project inquiry.',
    failed: 'WhatsApp could not send this inquiry. Nothing was added to an admin inbox. Check the delivery configuration or use the manual WhatsApp option.',
    unknown: 'The sending attempt did not return a definite result. It may have reached WhatsApp. Do not submit the same inquiry again without checking with CoffeeCODEHub.',
  };
  const canRetry = ['unconfigured', 'failed'].includes(status) && !!session.fields?.clientName;
  return {
    requestId: session.requestId, status,
    recipient: session.deliveryRecipient || whatsappConfig().recipient,
    message: messages[status], canRetry,
    ...(canRetry ? { whatsappUrl: manualLink(transportRecord(session)) } : {}),
  };
}

async function recoverInterrupted(session) {
  if (session.deliveryStatus === 'processing' &&
      new Date(session.deliveryStartedAt || 0).getTime() < Date.now() - 60000) {
    return await Session.findOneAndUpdate(
      { _id: session._id, deliveryStatus: 'processing', deliveryStartedAt: session.deliveryStartedAt },
      { $set: { deliveryStatus: 'unknown', deliveryError: 'Interrupted send; no automatic retry.', deliveryUpdatedAt: new Date() } },
      { returnDocument:'after' },
    ) || session;
  }
  return session;
}

// The caller holds a database-backed session lock. Persist 'processing' BEFORE
// contacting Meta. A crash or timeout never silently retries an uncertain send.
async function deliver(session, fields) {
  if (CONFIRMED.has(session.deliveryStatus) || ['processing', 'unknown'].includes(session.deliveryStatus)) return session;
  const config = whatsappConfig();
  session.fields = fields;
  session.requestId ||= `CCH-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  session.deliveryRecipient = config.recipient;
  session.confirmedAt = new Date();
  session.deliveryError = '';
  session.deliveryUpdatedAt = new Date();
  if (!config.ready) {
    session.deliveryStatus = 'unconfigured';
    await session.save();
    return session;
  }
  session.deliveryStatus = 'processing';
  session.deliveryAttemptId = `${session.requestId}:${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  session.deliveryMessageId = undefined;
  session.deliveryStartedAt = new Date();
  session.deliveryAttempts = (session.deliveryAttempts || 0) + 1;
  await session.save();
  let result, failure;
  try { result = await sendInquiry(transportRecord(session)); }
  catch (error) { failure = error; }
  const update = failure
    ? { deliveryStatus: failure.ambiguous ? 'unknown' : 'failed', deliveryError: String(failure.message).slice(0, 400), deliveryUpdatedAt: new Date() }
    : { deliveryStatus: 'accepted', deliveryMessageId: result.id, deliveryError: '', deliveryUpdatedAt: new Date(), fields: {}, messages: [] };
  // A signed provider webhook may already have advanced this receipt. Never
  // overwrite delivered/read/failed with a later HTTP 'accepted' response.
  const saved = await Session.findOneAndUpdate(
    { _id: session._id, deliveryStatus: 'processing' }, { $set: update }, { returnDocument:'after' },
  );
  return saved || await Session.findById(session._id) || { ...session, ...update };
}
module.exports = { CONFIRMED, transportRecord, receipt, recoverInterrupted, deliver };
