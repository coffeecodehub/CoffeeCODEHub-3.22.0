'use strict';

const {languageHint, normalizeCode, localIntent, policyReply} = require('./supportLanguages');
const {outOfScope, facetFor} = require('./supportDialogue');
const answerPlan = require('./websiteAnswerPlan');
const {loadWebsiteSources} = require('./websiteSources');

function result(text, language, intent, extra = {}) {
  return {text, language, intent, mode: 'website-extract', modelStatus: 'not-needed',
    sources: [], grounding: 'support-policy', weightsTrained: false, ...extra};
}
const policyKinds = {'language-switch':'switch', 'human-request':'human', 'meeting-request':'meeting', unclear:'unknown'};
function localPolicy(intent, code, extra = {}) {
  const p = policyReply(policyKinds[intent] || intent, code, extra);
  if (!p) return null;
  return result(p.text, p.language, intent === 'closing' ? 'acknowledgement' : intent);
}
function actionClaim(text) {
  return /\b(?:we|i|our team) (?:have )?(?:already )?(?:booked|sent|emailed|transferred|will contact)|team.{0,25}(?:contact karegi|raabta karegi)|(?:j['’]ai|nous avons).{0,20}(?:envoy[eé]|r[eé]serv[eé]|transf[eé]r[eé])|notre [eé]quipe vous contactera|(?:hemos|he).{0,20}(?:enviado|reservado|transferido)|(?:nuestro equipo|el equipo).{0,20}contactar[aá]|تم (?:حجز|إرسال|تحويل)|(?:بک|منتقل|ارسال).{0,12}(?:ہو گئی|ہو گیا|کر دیا)/iu.test(text);
}
function checkGenerated(text, evidence) {
  return typeof text === 'string' && text.trim() && text.length <= 2300 &&
    !actionClaim(text) && !require('./supportModel').unsafeGeneratedText(text, evidence);
}

async function answerMultilingual(question, history = [], {fetcher = fetch, signal, documents, knowledgeOnly = false} = {}) {
  // Existing knowledge-only English source-extraction behavior remains available.
  if (process.env.SUPPORT_MULTILINGUAL !== 'true') return null;
  if (signal?.aborted) throw signal.reason || new Error('Cancelled');
  const hint = languageHint(question, history);
  const forcedEnglish = process.env.SUPPORT_REPLY_LANGUAGE === 'en';
  let code = forcedEnglish ? 'en' : normalizeCode(hint.code || '');
  const hintedIntent = localIntent(question, history);
  const capable = !knowledgeOnly && process.env.SUPPORT_AI_PROVIDER === 'groq' && Boolean(process.env.GROQ_API_KEY);
  const knownRequirements = history.some(m => ['visitor','user'].includes(m.role || m.sender) &&
    /\b(?:menu|booking|admin panel|dashboard|checkout|products|cms)\b/i.test(m.text || m.content || ''));
  let attempted = false;
  let intent = hintedIntent;
  let actionIntent = '';
  const knownLanguage = Boolean(code && (hint.confident || hint.explicit));
  const firstTurn = !history.some(m => ['visitor','user'].includes(m.role || m.sender));

  async function policy(kind, target = code || 'en', options = {}) {
    const local = localPolicy(kind, target, {...options});
    if (local) return local;
    // Unknown catalog languages can use the model to translate a fixed policy,
    // without sending the customer's private request or their history.
    const english = localPolicy(kind, 'en', options) || localPolicy('unknown', 'en');
    if (capable && !options.noProvider) {
      attempted = true;
      const answer = await require('./groqSupport').replyFromGroq(
        'Translate this fixed support message without additions:\n' + english.text, [], [],
        {fetcher, signal, languageCode: target, responseKind: 'policy-translation'});
      if (!checkGenerated(answer.text, [])) throw new Error('Invalid translated policy');
      return result(answer.text, target, kind === 'closing' ? 'acknowledgement' : kind,
        {mode: answer.mode, modelStatus: 'used', grounding: 'support-policy-translated'});
    }
    return {...english, requestedLanguage: target, fallbackReason: 'LOCAL_TRANSLATION_UNAVAILABLE'};
  }
  function unavailable(error, requestedIntent = intent) {
    const type = ['pricing','private','off-topic','timeline'].includes(requestedIntent) ? requestedIntent : 'unavailable';
    const local = localPolicy(type, code || 'en', {knownRequirements}) || localPolicy(type, 'en', {knownRequirements});
    const safeIntent = actionIntent || (['human-request','meeting-request'].includes(requestedIntent) ? 'assistance-info' : requestedIntent);
    return {...local, intent: safeIntent || 'unknown', modelStatus: attempted ? 'fallback' : 'not-needed',
      fallbackReason: error?.code || 'MODEL_UNAVAILABLE', ...(local.language !== code && code ? {requestedLanguage: code} : {}),
      ...(actionIntent ? {action: 'human-handoff'} : {})};
  }

  try {
    // Deterministic guards/social replies run before old English/Urdu branches.
    if (hintedIntent === 'private' || (outOfScope(question) && hintedIntent !== 'summary')) {
      intent = hintedIntent === 'private' ? 'private' : 'off-topic';
      return await policy(intent, code || 'en', {noProvider: !capable});
    }
    const social = ['greeting','acknowledgement','closing','language-switch'].includes(hintedIntent);
    if (social && (knownLanguage || firstTurn)) {
      return await policy(hintedIntent, code || 'en', {noProvider: !capable});
    }
    const human = hintedIntent === 'human-request';
    const meeting = hintedIntent === 'meeting-request';
    if (human || meeting) {
      const type = meeting ? 'meeting-request' : 'human-request';
      actionIntent = type;
      const p = await policy(type, code || 'en', {noProvider: !capable});
      return {...p, action: 'human-handoff'};
    }
    if (!capable) return null;

    // A single classifier/answer route handles all conversational intents.
    attempted = true;
    const detected = await require('./multilingualUnderstanding').understandMultilingual(question, history, {fetcher, signal});
    if (!forcedEnglish && (!knownLanguage || !code)) code = normalizeCode(detected.languageCode);
    if (!code) code = 'en';
    intent = ['summary','pricing','timeline','language-switch','greeting','acknowledgement','closing'].includes(hintedIntent)
      ? hintedIntent : detected.intent;
    const query = detected.searchQuery;
    const translatedIntent = localIntent(query, []);
    if (translatedIntent === 'private') intent = 'private';
    const facet = facetFor(query);
    if (['pricing','timeline','policy','guarantee','company','contact','portfolio'].includes(facet) &&
        !['summary','language-switch','greeting','acknowledgement','closing','private'].includes(intent)) intent = facet;

    if (['private','off-topic','unclear','greeting','acknowledgement','closing','language-switch'].includes(intent)) {
      return await policy(intent);
    }
    if (intent === 'human-request' || intent === 'meeting-request') {
      // A classifier-only action label cannot change conversation ownership.
      // The queue also replays stored intent labels, so do not store an action intent.
      return {...await policy(intent), intent: 'assistance-info'};
    }
    if (intent === 'summary') {
      const answer = await require('./groqSupport').replyFromGroq(question, history, [],
        {fetcher, signal, languageCode: code, responseKind: 'summary'});
      if (!checkGenerated(answer.text, [])) throw new Error('Invalid generated summary');
      return result(answer.text, code, 'summary', {mode: answer.mode, modelStatus: 'used', grounding: 'conversation-context-generated'});
    }

    const index = documents !== undefined
      ? {documents, fingerprint: 'supplied-test-documents'} : await loadWebsiteSources();
    if (!Array.isArray(index.documents)) throw new Error('Invalid website document list');
    let retrievalQuery = query;
    if (intent === 'pricing' && !answerPlan.pricing.test(retrievalQuery)) retrievalQuery += ' pricing';
    if (intent === 'timeline' && !answerPlan.timeline.test(retrievalQuery)) retrievalQuery += ' delivery timeline';
    const evidence = require('./multilingualRetrieval').retrieveMultilingual(
      {...detected, intent, searchQuery: retrievalQuery}, history, index.documents);
    // An unquoted project price is a policy response, not an invented numeric quote.
    if (intent === 'pricing' && !evidence.some(d => /[$£€₨₹]\s*\d|\b(?:PKR|USD|EUR|GBP|Rs\.?)\s*\d|\d\s*(?:rupees|dollars|PKR|USD)\b/i.test(d.text || ''))) {
      return await policy('pricing', code, {knownRequirements});
    }
    if (!evidence.length) return await policy(intent === 'timeline' ? 'timeline' : 'unknown');

    const answer = await require('./groqSupport').replyFromGroq(question, history, evidence,
      {fetcher, signal, languageCode: code, responseKind: intent});
    if (!checkGenerated(answer.text, evidence)) throw new Error('Unsafe generated response');
    return result(answer.text, code, intent, {mode: answer.mode, modelStatus: 'used',
      grounding: 'published-context-generated', indexFingerprint: index.fingerprint,
      sources: evidence.map(({id, title, url}) => ({id, title, url}))});
  } catch (e) {
    if (signal?.aborted) throw signal.reason || e;
    // Complete the response here: never fall through to a second legacy API call.
    return unavailable(e);
  }
}
module.exports = {answerMultilingual, checkGenerated, actionClaim};
