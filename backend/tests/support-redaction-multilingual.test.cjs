'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {redactCredentials} = require('../services/supportRedaction');

const samples = [
  ['English copula', 'My password is DemoEnglishSecret901', 'DemoEnglishSecret901'],
  ['English colon', 'password: DemoEnglishSecret902', 'DemoEnglishSecret902'],
  ['English assignment', 'password=DemoEnglishSecret903', 'DemoEnglishSecret903'],
  ['JSON credential', '{"api_key":"DemoJSONSecret904"}', 'DemoJSONSecret904'],
  ['Quoted phrase', 'password="My Demo Password"', 'My Demo Password'],
  ['Escaped quote', 'password="My \\"Demo\\" Password"', 'Demo'],
  ['Single quote phrase', "password is 'my demo phrase'", 'my demo phrase'],
  ['Smart quotes', 'password is “my demo phrase”', 'my demo phrase'],
  ['Direct quoted value', 'password "my demo phrase"', 'my demo phrase'],
  ['Unfinished quoted value', 'password="my demo phrase', 'my demo phrase'],
  ['Roman Urdu copula', 'Mera password hai DemoRomanSecret913', 'DemoRomanSecret913'],
  ['Roman Urdu trailing copula', 'Mera password DemoRomanSecret915 hai.', 'DemoRomanSecret915'],
  ['French', 'Mon mot de passe est DemoFrenchSecret912', 'DemoFrenchSecret912'],
  ['French quoted phrase', 'Mon mot de passe est «mon faux mot de passe»', 'mon faux mot de passe'],
  ['Urdu trailing copula', 'میرا پاس ورڈ DemoUrduSecret914 ہے', 'DemoUrduSecret914'],
  ['Urdu assignment', 'میرا پاس ورڈ: DemoUrduSecret916', 'DemoUrduSecret916'],
  ['Arabic', 'كلمة المرور هي DemoArabicSecret917', 'DemoArabicSecret917'],
  ['Arabic possessive', 'كلمة المرور الخاصة بي هي DemoArabicSecret918', 'DemoArabicSecret918'],
  ['Arabic quoted phrase', 'كلمة المرور هي "سر عربي مع مسافات"', 'سر عربي مع مسافات'],
  ['Arabic directional marks', 'كلمة المرور \u202eDemoArabicSecret919\u202c هي', 'DemoArabicSecret919'],
  ['Arabic vowels', 'كَلِمَة الْمُرُور هي DemoArabicSecret920', 'DemoArabicSecret920'],
  ['Spanish', 'Mi contraseña es DemoSpanishSecret921', 'DemoSpanishSecret921'],
  ['German', 'Mein Passwort ist DemoGermanSecret922', 'DemoGermanSecret922'],
  ['Portuguese', 'Minha senha é DemoPortugueseSecret923', 'DemoPortugueseSecret923'],
  ['Groq key', 'gsk_abcdefghijklmnopqrstuvwxyz', 'gsk_abcdefghijklmnopqrstuvwxyz'],
  ['OpenAI key', 'sk-abcdefghijklmnopqrstuvwxyz', 'sk-abcdefghijklmnopqrstuvwxyz'],
  ['Google key', 'AIzaabcdefghijklmnopqrstuvwxyz', 'AIzaabcdefghijklmnopqrstuvwxyz'],
  ['Bearer', 'Authorization: Bearer DemoBearerTokenABC123', 'DemoBearerTokenABC123'],
  ['Multiple assignments', 'password=FirstDemo; access_token: SecondDemo; Mera password hai ThirdDemo', 'ThirdDemo']
];
for (const [label, input, secret] of samples) test('redacts ' + label, () => {
  const safe = redactCredentials(input);
  assert.ok(!safe.includes(secret), label + ' retained its synthetic credential');
  assert.match(safe, /\[(?:credential|secret|token) removed\]/);
  assert.equal(redactCredentials(safe), safe, 'Redaction must be idempotent');
});

test('preserves normal website and authentication requirements', () => {
  for (const input of [
    'I need password reset, online booking and an admin panel.',
    'Can you add API key integration to my website?',
    'How does Bearer token authentication work?',
    'Explain Bearer authentication and authorization.',
    'I want a login page and secure password storage.',
    'Mujhe menu aur admin panel chahiye.',
    'Comment fonctionne la réinitialisation du mot de passe ?',
    'Necesito restablecer mi contraseña.',
    'Wie funktioniert das Zurücksetzen des Passworts?',
    'هل تدعمون إعادة تعيين كلمة المرور؟',
    'کیا ویب سائٹ میں پاس ورڈ ری سیٹ کا فیچر ہو سکتا ہے؟'
  ]) assert.equal(redactCredentials(input), input);
});

test('retains independent project requirements after a credential assignment', () => {
  const safe = redactCredentials('My password is DemoSecretA; I need a menu, booking and an admin panel.');
  assert.ok(!safe.includes('DemoSecretA'));
  assert.match(safe, /I need a menu, booking and an admin panel\./);
  const multi = redactCredentials('password="first secret"\nI need a new website.\napi_key=SecondSecret');
  assert.match(multi, /I need a new website\./);
  assert.ok(!multi.includes('first secret') && !multi.includes('SecondSecret'));
});

test('does not match credential label substrings inside unrelated Unicode words', () => {
  for (const s of ['nopassword=KeepText', 'ضpassword=KeepText', 'بِpassword=KeepText', 'passwordReset=KeepText', 'mot de passepartout=KeepText']) {
    assert.equal(redactCredentials(s), s);
  }
});

test('handles nullable values and numeric text', () => {
  assert.equal(redactCredentials(null), ''); assert.equal(redactCredentials(undefined), '');
  assert.equal(redactCredentials(0), '0');
});
