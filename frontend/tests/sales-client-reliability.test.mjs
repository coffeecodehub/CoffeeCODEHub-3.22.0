import test from 'node:test';
import assert from 'node:assert/strict';
import {createReplyRequests, replyRequestId, salesRulesChanged} from '../src/lib/reply-requests.mjs';

test('a retry after an unknown reply outcome reuses the original key', () => {
  let serial = 0;
  const requests = createReplyRequests(() => `request-${++serial}`);
  const first = requests.get('client-a', 'Hello');
  assert.equal(requests.get('client-a', 'Hello'), first);
  assert.equal(requests.get('client-a', ' Hello '), first);
  assert.notEqual(requests.get('client-b', 'Hello'), first);
  assert.notEqual(requests.get('client-a', 'Different reply'), first);
  assert.equal(requests.get('client-a', 'Hello'), first);
});

test('only a confirmed matching reply releases its request key', () => {
  let serial = 0;
  const requests = createReplyRequests(() => `request-${++serial}`);
  const first = requests.get('client-a', 'Hello');
  requests.confirmed('client-a', 'Hello', 'wrong-key');
  assert.equal(requests.get('client-a', 'Hello'), first);
  requests.confirmed('client-b', 'Hello', first);
  assert.equal(requests.get('client-a', 'Hello'), first);
  requests.confirmed('client-a', 'Hello', first);
  assert.notEqual(requests.get('client-a', 'Hello'), first);
});

test('reply keys meet both support and sales endpoint requirements', () => {
  for (let i = 0; i < 20; i++) assert.match(replyRequestId(), /^[A-Za-z0-9-]{16,100}$/);
});

test('policy approval detects edits without treating runtime state as an edit', () => {
  const saved = {senderName:'CoffeeCODEHub',dailyLimit:10,workingDays:[1,2,3,4,5],paused:true,revision:3};
  assert.equal(salesRulesChanged({...saved}, saved), false);
  assert.equal(salesRulesChanged({...saved,paused:false,revision:4}, saved), false);
  assert.equal(salesRulesChanged({...saved,workingDays:[5,4,3,2,1]}, saved), false);
  assert.equal(salesRulesChanged({...saved,dailyLimit:50}, saved), true);
  assert.equal(salesRulesChanged({...saved,workingDays:[1,2,3,4]}, saved), true);
  assert.equal(salesRulesChanged({...saved,autoBook:true}, saved), true);
});
