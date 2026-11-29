// A lost HTTP response must not turn a retry into a second human message.
export function replyRequestId() {
  return globalThis.crypto?.randomUUID?.() || `reply-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export function createReplyRequests(makeId = replyRequestId) {
  const pending = new Map();
  const key = (conversationId, text) => JSON.stringify([String(conversationId), String(text).trim()]);
  return {
    get(conversationId, text) {
      const item = key(conversationId, text);
      if (!pending.has(item)) pending.set(item, makeId());
      return pending.get(item);
    },
    confirmed(conversationId, text, requestId) {
      const item = key(conversationId, text);
      if (pending.get(item) === requestId) pending.delete(item);
    }
  };
}

// Compare only editable policy fields; runtime status changes are not edits.
export function salesRulesChanged(current, saved) {
  if (!current || !saved) return false;
  const fields = ['senderName', 'postalAddress', 'websiteUrl', 'teamTimezone', 'calendarId',
    'meetingMinutes', 'bufferMinutes', 'workingStart', 'workingEnd', 'dailyLimit',
    'minGapMinutes', 'followupDays', 'maxFollowups', 'maxMeetingsPerDay', 'autoReplies', 'autoBook'];
  return fields.some(field => current[field] !== saved[field]) ||
    JSON.stringify([...(current.workingDays || [])].sort()) !== JSON.stringify([...(saved.workingDays || [])].sort());
}
