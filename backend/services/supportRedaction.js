'use strict';

/**
 * Redact recognizable credential assignments before customer text enters a model
 * request. This is a conservative pattern filter, not a guarantee that arbitrary
 * prose, encodings or every language can be recognized as a secret.
 *
 * Contact details remain the responsibility of privacySafeText. Requiring an
 * assignment/copula (or a quoted value) avoids erasing product requirements such
 * as "password reset", "API key integration" and "admin panel".
 */
const MARKER = '[credential removed]';
const ARABIC_MARKS = '[\\u064b-\\u065f\\u0670]*';
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const arabic = value => [...value].map(char => /[\u0600-\u06ff]/u.test(char)
  ? escape(char) + ARABIC_MARKS : /\s/u.test(char) ? '[ \\t]+' : escape(char)).join('');

const labels = [
  'password', 'passwd', 'pwd', 'passcode',
  'api[ _-]?key', '(?:access|refresh|auth)[ _-]?token',
  '(?:client[ _-]?)?secret(?:[ _-]?(?:key|token))?',
  'mot[ \\t]+de[ \\t]+passe', 'cl[eé][ \\t]+(?:api|secr[eè]te)',
  'contrase[nñ]a', 'clave[ \\t]+(?:api|secreta)',
  'passwort', 'api[ _-]?schl[uü]ssel', 'senha', 'chave[ \\t]+(?:api|secreta)',
  arabic('پاس ورڈ'), arabic('پاسورڈ'), arabic('خفیہ کلید'), arabic('خفیہ ٹوکن'),
  arabic('كلمة المرور'), arabic('كلمة السر'), arabic('مفتاح') + '[ \\t]+API'
].join('|');
const label = '(?<![\\p{L}\\p{M}\\p{N}_])(?:' + labels + ')(?![\\p{L}\\p{M}\\p{N}_])';
const copula = '(?:is|hai|hay|hain|hae|est|es|ist|[eé]|' +
  [arabic('ہے'), arabic('ہیں'), arabic('هي'), arabic('هى'), arabic('هو')].join('|') + ')';
const arabicPossessive = '(?:[ \\t]+' + arabic('الخاصة بي') + '|[ \\t]+' + arabic('الخاص بي') + ')?';
const quoted = [
  '"(?:\\\\.|[^"\\\\\\r\\n])*"',
  "'(?:\\\\.|[^'\\\\\\r\\n])*'",
  '“[^”\\r\\n]*”', '‘[^’\\r\\n]*’', '«[^»\\r\\n]*»', '`[^`\\r\\n]*`'
].join('|');
// An opening quote without a closing quote protects the rest of that line.
const unfinishedQuote = '(?:"[^"\\r\\n]*|\'[^\'\\r\\n]*|“[^”\\r\\n]*|‘[^’\\r\\n]*|«[^»\\r\\n]*|`[^`\\r\\n]*)(?=\\r?\\n|$)';
const bare = '[^\\s,;،؛<>]+';
const value = '(?:' + quoted + '|' + unfinishedQuote + '|' + bare + ')';
const ownMarker = '(?!\\[(?:credential|secret|token) removed\\])';
const assignment = new RegExp(
  '(' + label + '["\'”’]?' + arabicPossessive + '[ \\t]*(?:[:=：][ \\t]*|' + copula + '(?=[ \\t])[ \\t]+))' + ownMarker + '(' + value + ')', 'giu');
const directlyQuoted = new RegExp('(' + label + '[ \\t]+)(' + quoted + '|' + unfinishedQuote + ')', 'giu');
const trailingCopula = new RegExp('(' + label + '[ \\t]+)(' + value + ')([ \\t]+' + copula + '(?![\\p{L}\\p{M}\\p{N}_]))', 'giu');

function mask(value) {
  const pairs = {'"':'"', "'":"'", '“':'”', '‘':'’', '«':'»', '`':'`'};
  const close = pairs[value[0]];
  if (close && value.endsWith(close) && value.length > 1) {
    return value[0] + MARKER + close;
  }
  return MARKER;
}

function redactCredentials(value) {
  // Directional controls are formatting, not part of a credential label. Removing
  // them also makes the resulting diagnostic/customer text less ambiguous.
  let text = String(value ?? '').normalize('NFKC')
    .replace(/[\u061c\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '');
  text = text.replace(assignment, (_, prefix, secret) => prefix + mask(secret))
    .replace(directlyQuoted, (_, prefix, secret) => prefix + mask(secret))
    .replace(trailingCopula, (_, prefix, secret, suffix) => prefix + mask(secret) + suffix);
  text = text.replace(/(?<![\p{L}\p{M}\p{N}_])(?:gsk_[A-Za-z0-9_-]{12,}|sk[-_][A-Za-z0-9_-]{12,}|AIza[A-Za-z0-9_-]{12,})(?![\p{L}\p{M}\p{N}_])/gu, '[secret removed]');
  return text.replace(/(?<![\p{L}\p{M}\p{N}_])(Bearer[ \t]+)([A-Za-z0-9._~+\/-]{8,}=*)(?![\p{L}\p{M}\p{N}_])/giu, (_, prefix, token) =>
    /^(?:authentication|authorization|credentials)$/i.test(token) ? prefix + token : prefix + '[token removed]');
}

module.exports = {redactCredentials};
