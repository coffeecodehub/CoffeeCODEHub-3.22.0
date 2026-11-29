const crypto = require('node:crypto');
function validSignature(rawBody, signature, secret) {
  if (!secret || !Buffer.isBuffer(rawBody) || !/^sha256=[a-f0-9]{64}$/i.test(signature || '')) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  return crypto.timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'));
}
function verifyToken(actual, expected) {
  if (typeof actual !== 'string' || !expected) return false;
  const a = Buffer.from(actual), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
// Later/duplicate events must not move a delivered or read receipt backwards.
function previousStates(status) {
  return {
    sent: ['processing', 'accepted', 'unknown'],
    delivered: ['processing', 'accepted', 'sent', 'unknown', 'failed'],
    read: ['processing', 'accepted', 'sent', 'delivered', 'unknown', 'failed'],
    failed: ['processing', 'accepted', 'sent', 'unknown'],
  }[status] || [];
}
module.exports = { validSignature, verifyToken, previousStates };
