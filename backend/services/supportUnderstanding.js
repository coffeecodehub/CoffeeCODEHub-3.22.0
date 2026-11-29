/** A conservative input gate, not a replacement for language-model understanding.
 * Random/unclear text must never become a customer requirement. This module does
 * not read secrets, send messages, change handoff controls, or claim an action.
 */
const clean = value => String(value || '').normalize('NFKC').replace(/[\u0000-\u001f]/g, ' ').trim();
const lastAssistant = history => [...history].reverse().find(m => ['ai', 'human'].includes(m.role))?.text || '';
const visitorTexts = history => history.filter(m => m.role === 'visitor').slice(-10).map(m => clean(m.text));
const siteTerms = /\b(web(?:[ -]?site|sites|sit|sitte|iste|iste)?|website|websites|webpage|page|domain|hosting|ssl|cms|wordpress|woocommerce|shopify|ecommerce|e-commerce|online store|online shop|software|dashboard|crm|api|backend|frontend|database|integration|mobile app|android|ios|flutter|react|next\.?js|ui|ux|uiux|figma|prototype|wireframe|design|branding|logo|seo|geo|search engine|google ranking|marketing|social media|video|reels?|editing|certificate|quiz|internship|application portal|coffeecodehub|booking|checkout|cart|payment gateway|website security|responsive|accessibility|maintenance)\b|ویب\s*سائٹ|ویبسائٹ|موبائل|ایپ|ڈیزائن|مارکیٹنگ|سرٹیفکیٹ|ویڈیو|سافٹ\s*ویئر|ہوسٹنگ|گوگل/iu;
const projectIntent = /\b(build|building|make|create|creating|develop|design|need|want|plan|planning|project|integrate|add|feature|sell|business|client|customer|store|shop)\b|\b(banwa\w*|bana\w*|bnwa\w*|bnana|chahiye|chahye|chaiye|mujhe|mujhay)\b|بنانا|بنوانا|بنوانی|چاہیے|کاروبار/iu;
const projectNoun = /\b(website|web site|app|software|platform|portal|integration|feature|project|business)\b|ویب\s*سائٹ|ایپ|سافٹ/iu;
const issueWords = /\b(slow|crash|error|broken|bug|failed|timeout|timed out|not (?:working|playing|loading|opening|sending)|doesn.t (?:work|play|load)|won.t (?:load|play|open)|cannot|can.t|loading|problem|issue)\b|\b(nae|nahi|ni)\b.{0,15}\b(chal|chlt|ara|araha)|مسئلہ|خراب|نہیں/iu;
const serviceQuestion = /\b(services?|pricing|prices?|cost|budget|quote|quotation|timeline|deadline|duration|process|deliverables|portfolio|refund|discount|contact|phone|email|whatsapp|address|office|location|hours|team|owner|founder|ceo|company|agency|support|help|project|features?|requirements?|pages|clients?|payments?|how long|how much|how soon)\b|\b(qeemat|keemat|kimat|kitna|kitne|kitnay|waqt|din|tareeqa|rabta|sahulat)\b|قیمت|کتن|وقت|خدمات|رابطہ|ٹیم|درخواست/iu;
const shortFollowup = /^(?:new|existing|redesign|from scratch|restaurant|salon|bakery|school|academy|clinic|hotel|gym|agency|fashion|clothing|real estate|shop|store|business|yes|no|ok|okay|sure|both|not sure|i don.t know|tell me more|explain more|why|how|what|more|new one|existing one|nayi|nai|purani|han|haan|ji|theek|pata nahi|ہاں|نہیں|جی|نئی|پرانی)[.!?\s]*$/iu;
const filler = /^(?:hi|hello|hey|hello there|good morning|good evening|salam|aoa|assalam[ -]?o?[ -]?alaikum|thanks|thank you(?: so much)?|thanks so much|shukriya|jazakallah|bye|goodbye|how are you|who are you|are you (?:a )?(?:human|bot|ai)|what can you do|can you help(?: me)?|help(?: me)?|السلام علیکم|شکریہ)[!.?\s]*$/iu;
function hasContext(history) { return visitorTexts(history).some(t => siteTerms.test(t) || serviceQuestion.test(t)); }
function suppressFollowups(question, history = []) {
 return [...visitorTexts(history), clean(question)].some(t => /(?:don.t|do not|stop)\s+(?:asking|ask)(?:\s+me)?\s+(?:any\s+|more\s+)?questions|just\s+(?:answer|explain)|no\s+(?:more\s+)?questions|sawal\s*(?:mat|mt)\s*(?:pooch|puch)/i.test(t));
}
function outputLanguage(question, history, detect) {
 // Default is simple English, even when the visitor writes Roman Urdu/Urdu.
 // The owner can explicitly choose 'auto' to restore multilingual replies.
 return process.env.SUPPORT_REPLY_LANGUAGE === 'auto' ? detect(question, history) : 'en';
}
function assessMessage(question, history = []) {
 const text = clean(question), lower = text.toLowerCase();
 const words = lower.match(/[\p{L}\p{N}]+/gu) || [];
 const previous = lastAssistant(history);
 const context = hasContext(history);
 const result = (kind, reason) => ({kind, reason});
 if (!text) return result('unclear', 'empty');
 if (/\b(?:my|our)\s+(?:order|project|application|payment)\s+(?:status|details|progress)|check (?:my|our) (?:order|project|payment|application)/i.test(text))return result('private-status','no-private-account-access');
 if (filler.test(text) || /^(?:👋|👍|🙏|😊|🙂)+$/.test(text)) return result('social', 'greeting-or-ack');
 const hasSite = siteTerms.test(text);
 const hasIssue = issueWords.test(text);
 const abusive = /\b(idiot|stupid|moron|useless|shut up|fuck you|fucking bot|bitch|dumb bot|bakwas|bkwas|chawal|chawli|bewaqoof|pagal)\b|بکواس|بیوقوف/iu.test(text);
 const feedback = /(?:not|don.t|do not|aren.t|cannot|can.t)\s+(?:what i asked|understand(?:ing)?|helping)|you (?:missed|ignored)|wrong (?:answer|reply)|stop repeating|answer (?:my|the) question|samajh\s*(?:nahi|nae)|samjh\s*(?:nahi|nae)|meri\s*(?:baat|bt)|understand\s*me|سمجھ.*نہیں|غلط.*جواب/i.test(text);
 if (abusive && !((hasSite || context) && hasIssue) && !serviceQuestion.test(text)) return result('abuse', 'insult-without-question');
 if (feedback || suppressFollowups(text) && !hasSite && !hasIssue) return result('feedback', 'conversation-repair');
 // Detect obvious keyboard mashing only. Unusual names and non-English text are
 // not "invalid" just because a dictionary does not contain them.
 const junk = words.filter(w => /^(?:asdf[a-z]*|asdasd[a-z]*|qwert[a-z]*|qweqwe[a-z]*|zxcv[a-z]*|hjkl[a-z]*|jkl[a-z]*|dfgh[a-z]*|blah|bla|blabla|randomtext|testtesttest)$/.test(w) || /^(.)\1{4,}$/u.test(w));
 if (junk.length && (junk.length / Math.max(words.length, 1) >= 0.35 || junk.length >= 2)) return result('unclear', 'keyboard-mash');
 if (!words.length) return result('unclear', 'symbols-only');
 if (words.length === 1 && /^\d+$/.test(words[0])) {
  if (/how many|number of|pages|budget|price|target|date|week|month|day|kitne|kitna|کتن/i.test(previous) && words[0].length <= 8) return result('project', 'numeric-answer');
  return result('unclear', 'number-without-question');
 }
 if (words.length === 1 && /^[bcdfghjklmnpqrstvwxyz]{6,}$/i.test(words[0])) return result('unclear', 'unreadable-token');
 const explicitNonSite = /\b(favou?rite (?:food|dish|colour|color|movie|song)|what (?:did|do) you eat|cook|recipe|biryani|pasta|pizza recipe|cricket score|football score|who won|world cup|weather|temperature|capital of|capital city|prime minister|president|election|bitcoin price|stock price|investment advice|medical diagnosis|symptoms|marry me|be my girlfriend|tell me a joke|write (?:a |me a )?(?:poem|song)|solve.*equation|calculus|homework|horoscope|zodiac)\b|موسم|بریان.*ترکیب|کرکٹ.*اسکور/iu.test(text);
 // A weather app or a restaurant website is a valid project. A random question
 // does not become relevant merely by appending the word "website".
 const genuineProject = hasSite && projectNoun.test(text) && (projectIntent.test(text) || /(?:on|for|in|to|through|via) (?:my |our |a |the )?(?:website|app|platform)|website.*(?:widget|api|integration)/i.test(text));
 if (explicitNonSite && !genuineProject) return result('off-topic', 'outside-company-scope');
 if (/\b(?:blue banana|purple elephant|flying pizza|banana pineapple|pineapple banana|blue.*banana.*pineapple)\b/i.test(text) && !/\b(company|brand|called|named|sell|selling)\b/i.test(text)) return result('unclear', 'word-salad');
 if (/^\s*(?:\d+\s*[+*/=^-]\s*)+\d+\??\s*$/.test(text)) return result('off-topic', 'arithmetic');
 if (/\b(?:in|speak|reply|answer|use)\s+(?:simple |only )?(?:english|urdu)|roman\s*urdu|اردو\s*میں|simple english|easy english/i.test(text)) return result('project', 'language-request');
 if (hasSite || serviceQuestion.test(text) || context && hasIssue) return result('project', 'website-or-support-question');
 if (context && (shortFollowup.test(text) || /^(?:and|also|what about|aur|uska|iska|یہ|اور)\b/i.test(text) && /\b(more|same|price|time|cost|one|features|pages|menu|booking|logo|design)\b/i.test(text))) return result('project', 'contextual-followup');
 if (context && /business|industry|what.*(?:for|company)|kis business|کاروبار/i.test(previous) && words.length <= 8 && !/[?؟]/.test(text) && !/^(what|who|where|why|how|can|do|is|are)\b/i.test(text)) return result('project', 'business-name');
 if (context && /(?:feature|customer.*do|need|requirement|pages|scope)/i.test(previous) && /\b(menu|bookings?|orders?|calendar|inventory|login|catalog|catalogue|dashboard|payment|products|forms|appointments|newsletter|languages|chat|tracking|delivery)\b/i.test(text)) return result('project', 'feature-answer');
 if (context && /(?:date|timeline|launch|deadline|budget|price|cost)/i.test(previous) && /\b(week|month|day|year|tomorrow|today|next|january|february|march|april|may|june|july|august|september|october|november|december|usd|pkr|rupees|dollars|no rush|flexible|discuss)\b|[$£€]|\d{1,4}[-/]\d{1,2}/i.test(text)) return result('project', 'timeline-or-budget-answer');
 if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text) || /^\+?[\d ()-]{10,20}$/.test(text)) return result('contact', 'contact-only');
 if (shortFollowup.test(text)) return result('clarify', 'no-context');
 // Unknown meaningful words: ask once rather than guess an intent or insult a
 // visitor. Relevant custom FAQ matching can still answer this in the caller.
 return result('clarify', 'unmatched');
}
function guidance(kind) {
 const replies = {
  unclear: "I’m not sure what you mean. Please ask a clear question about our website or services.",
  'off-topic': 'I can help with CoffeeCODEHub and its digital services. That question is outside this chat’s scope. Do you have a question about a website, app, or another service?',
  abuse: 'I’m here to help. Please keep the chat respectful and tell me your website or service question.',
  feedback: 'Sorry, I missed your point. Please tell me the exact question you want answered. I’ll keep it simple.',
  clarify: 'Could you explain what you need? You can ask about our services, prices, project steps, or a website problem.',
  'private-status': 'I can’t view private order or project details here. Please ask for a human so the team can check your request.',
  contact: 'Thank you. Please do not share passwords or payment details here. What would you like help with?',
 };
 return replies[kind] || replies.clarify;
}
module.exports = {assessMessage, guidance, outputLanguage, suppressFollowups, siteTerms, issueWords};
