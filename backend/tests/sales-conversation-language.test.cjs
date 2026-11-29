'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('../services/autopilot/simulation');
const {createEngine} = require('../services/autopilot/engine');
const policy = require('../services/autopilot/policy');
const copy = require('../services/autopilot/conversationCopy');

function withAnswer(f, answer) {
  return createEngine({models: f.db, Company: f.Company, provider: f.provider, env: f.env, now: f.now, answer});
}
const meetings = [
  ['en', 'Can we schedule a meeting?', /consultation slots/, /Your consultation is booked/, /AI-assisted business communication/],
  ['roman-ur', 'Mujhe meeting chahiye.', /mulaqat ke liye/, /Aapki mulaqat/, /AI ki madad/],
  ['ur', 'مجھے ملاقات چاہیے۔', /ملاقات کے لیے/, /آپ کی ملاقات/, /AI کی مدد/],
  ['ar', 'أريد اجتماع معكم.', /أوقات متاحة/, /تم حجز استشارتك/, /بمساعدة الذكاء/],
  ['fr', 'Je voudrais un rendez-vous.', /créneaux disponibles/, /Votre consultation est réservée/, /assistée par l'IA/],
  ['es', 'Necesito una reunión con ustedes.', /horarios disponibles/, /Tu consulta está reservada/, /asistida por IA/]
];
for (const [code, question, offerPattern, bookedPattern, footerPattern] of meetings) {
  test(`actual email engine keeps ${code} through slots, BOOK A and confirmation`, async () => {
    const f = await fixture();
    await f.engine.tick();
    f.inbound(question);
    await f.engine.tick();
    const offer = f.db.Message.rows.find(m => m.purpose === 'slots');
    assert.ok(offer, JSON.stringify(f.db.Thread.rows[0]));
    assert.equal(offer.state, 'sent');
    assert.match(offer.text, offerPattern);
    for (const slot of f.db.Thread.rows[0].slots) {
      assert.ok(offer.text.includes(slot.label + ': ' + slot.display));
      assert.ok(offer.text.includes('BOOK ' + slot.label));
    }
    assert.match(f.sent.at(-1).body, footerPattern);
    assert.equal(f.events.size, 0);
    f.inbound('BOOK A');
    await f.engine.tick();
    assert.equal(f.events.size, 1);
    const confirmation = f.db.Message.rows.find(m => m.purpose === 'booking-confirmation');
    assert.equal(confirmation.state, 'sent');
    assert.match(confirmation.text, bookedPattern);
    assert.match(f.sent.at(-1).body, footerPattern);
    assert.equal(f.sent.at(-1).to, f.contact.email);
    assert.match(f.sent.at(-1).body, /STOP/);
    assert.equal(new URL(f.sent.at(-1).unsubscribe).origin, 'https://api.fixture.test');
    f.inbound('BOOK A'); await f.engine.tick(); assert.equal(f.events.size, 1);
  });
}

test('grounded multilingual answer is preserved without an English wrapper or repeated sales question', async () => {
  const f = await fixture(); await f.engine.tick();
  const text = 'Nous pouvons expliquer les services publiés de CoffeeCODEHub.';
  const engine = withAnswer(f, async () => ({text, intent: 'service', language: 'fr', mode: 'website-groq-rag', sources: [{id: 'approved-service'}]}));
  f.inbound('Pouvez-vous expliquer vos services ?'); await engine.tick();
  const answer = f.db.Message.rows.find(m => m.purpose === 'answer');
  assert.equal(answer.text, text); assert.equal(answer.state, 'sent');
  assert.doesNotMatch(f.sent.at(-1).body, /Thank you for your question|Would a short consultation/);
  assert.match(f.sent.at(-1).body, /assistée par l'IA/);
});

for (const response of [
  {intent: 'service', action: 'human-handoff'},
  {intent: 'human-request'},
  {intent: 'pricing'},
  {intent: 'timeline'},
  {intent: 'guarantee'}
]) {
  test('actual engine hands over action/commitment response: ' + JSON.stringify(response), async () => {
    const f = await fixture(); await f.engine.tick();
    const engine = withAnswer(f, async () => ({...response, text: 'A team member should review this request.', sources: [{id: 'published'}], mode: 'website-extract'}));
    f.inbound('Can you clarify the details?'); await engine.tick();
    assert.equal(f.db.Thread.rows[0].mode, 'human'); assert.equal(f.sent.length, 1);
    assert.equal(f.db.Message.rows.some(m => m.purpose === 'answer'), false);
    assert.equal(f.events.size, 0);
  });
}

const humanRequests = [
  'I would like to speak to your team.', 'Mujhe aapki team se baat karni hai.',
  'mujjya abi idea nae ha wo ma app ki team kay sath dicouss krn ga',
  'Je voudrais parler à votre équipe.', 'Quiero hablar con una persona.',
  'أريد التحدث مع فريقكم.', 'مجھے آپ کی ٹیم سے بات کرنی ہے۔'
];
for (const question of humanRequests) test('human request stops automatic sales: ' + question, async () => {
  const f = await fixture(); await f.engine.tick(); f.inbound(question); await f.engine.tick();
  assert.equal(f.db.Thread.rows[0].mode, 'human'); assert.equal(f.sent.length, 1); assert.equal(f.events.size, 0);
});

const optouts = ['Ne me contactez plus.', 'Désabonnez-moi.', 'Je ne suis pas intéressé.', 'Por favor, no me envíen más correos.', 'Quiero darme de baja.', 'No estoy interesado.', 'لا ترسل لي المزيد من الرسائل.', 'إلغاء الاشتراك', 'مجھے مزید ای میل نہ بھیجیں۔', 'Email band karo.', 'Nahi shukriya.'];
for (const question of optouts) test('localized opt-out works while globally paused: ' + question, async () => {
  const f = await fixture(); await f.engine.tick(); f.db.Settings.rows[0].paused = true;
  f.inbound(question); await f.engine.tick();
  assert.equal(f.db.Thread.rows[0].mode, 'stopped'); assert.ok(f.db.Contact.rows[0].suppressedAt); assert.equal(f.sent.length, 1);
});

test('meeting refusal and product features do not trigger calendar offers', () => {
  for (const text of ['Je ne veux pas de réunion maintenant.', 'No quiero una reunión ahora.', 'Mujhe meeting nahi chahiye.', 'ابھی میٹنگ نہیں چاہیے۔', 'لا أريد اجتماع الآن.']) {
    const actual = policy.classify({text}); assert.equal(actual.intent, 'question', text); assert.equal(actual.meetingDeferred, true, text);
  }
  assert.equal(policy.classify({text: 'I need a booking system for my website.'}).intent, 'question');
  assert.equal(policy.classify({text: 'I do not want a human. What services do you offer?'}).intent, 'question');
  assert.equal(policy.classify({text: "Don't unsubscribe me."}).intent, 'question');
});

test('translated quoted email footers do not create a new opt-out', () => {
  for (const separator of ['Le dimanche, l’équipe a écrit :', 'El domingo, el equipo escribió:']) {
    assert.equal(policy.classify({text: 'Can you explain your services?\n' + separator + '\nReply STOP to unsubscribe'}).intent, 'question');
  }
});

test('French follow-up uses the approved intro language and retains STOP', async () => {
  const f = await fixture();
  f.db.Thread.rows[0].firstMessage = {subject: 'Votre site web', body: 'Bonjour ! Puis-je vous poser une question sur votre site ?', generationMode: 'reviewed-draft-snapshot', evidenceIds: ['public-evidence']};
  await f.engine.tick(); f.advance(5 * 86400000); await f.engine.tick();
  const followup = f.db.Message.rows.find(m => m.purpose === 'followup');
  assert.ok(followup); assert.equal(followup.state, 'sent'); assert.match(followup.text, /Bonjour|précédent message/);
  assert.match(f.sent.at(-1).body, /répondez STOP/);
});

test('unsupported transactional language routes to a human before checking a calendar', async () => {
  const f = await fixture(); await f.engine.tick(); let busyCalls = 0;
  f.provider.busy = async () => {busyCalls++; return [];};
  f.inbound('Ich möchte ein Meeting.'); await f.engine.tick();
  assert.equal(f.db.Thread.rows[0].mode, 'human'); assert.equal(f.sent.length, 1); assert.equal(busyCalls, 0);
  assert.equal(copy.language('BOOK A', [{role: 'visitor', text: 'Je voudrais un rendez-vous.'}]), 'fr');
  assert.equal(copy.language('please book slot A', [{role: 'visitor', text: 'Je voudrais un rendez-vous.'}]), 'fr');
  assert.equal(copy.language('BOOK A', [{role: 'visitor', text: 'Ich brauche ein Meeting.'}]), null);
  assert.equal(copy.language('Καλημέρα', [{role: 'visitor', text: 'Hello'}]), null);
});
