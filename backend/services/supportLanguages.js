"use strict";

// High-confidence local hints and reviewed policy messages. Other languages go
// through the multilingual classifier; an unknown script is never called Urdu.
const clean = value => String(value == null ? "" : value).normalize("NFKC").trim();
const fold = value => clean(value).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’‘]/g, "'");
const codeAliases = {
  roman: "roman-ur", "roman-urdu": "roman-ur", "roman urdu": "roman-ur", "ur-latn": "roman-ur",
  urdu: "ur", english: "en", french: "fr", francais: "fr", spanish: "es", espanol: "es",
  arabic: "ar", german: "de", deutsch: "de", portuguese: "pt", italian: "it", persian: "fa", farsi: "fa",
  chinese: "zh", japanese: "ja"
};
function normalizeCode(value) {
  const code = fold(value).replace(/_/g, "-");
  if (codeAliases[code]) return codeAliases[code];
  if (/^ur-latn(?:-|$)/.test(code)) return "roman-ur";
  if (code === "roman-ur") return code;
  if (code.length > 40 || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(code)) return "";
  try { return Intl.getCanonicalLocales(code)[0].toLowerCase(); } catch (_) { return ""; }
}

const languageNames = {
  "roman-ur": ["roman urdu", "رومن اردو"],
  en: ["english", "anglais", "ingles", "انگریزی", "الانجليزية", "الانكليزية"],
  fr: ["french", "francais", "frances", "فرانسیسی", "الفرنسية"],
  es: ["spanish", "espanol", "espagnol", "ہسپانوی", "الاسبانية"],
  ur: ["urdu", "اردو", "الاردية"],
  ar: ["arabic", "arabe", "عربی", "العربية"],
  de: ["german", "deutsch", "allemand", "aleman"],
  pt: ["portuguese", "portugues", "portugais"],
  it: ["italian", "italiano", "italien"],
  zh: ["chinese", "mandarin", "中文", "中国话"],
  ja: ["japanese", "japonais", "japones", "日本語"],
  fa: ["persian", "farsi", "فارسی", "الفارسية"]
};
const namesToCodes = new Map(Object.entries(languageNames).flatMap(([code, names]) => names.map(name => [fold(name), code])));
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const namePattern = [...namesToCodes.keys()].sort((a, b) => b.length - a.length).map(escape).join("|");
const languageCapture = "(" + namePattern + ")(?![\\p{L}\\p{N}])";
const explicitPatterns = [
  // A standalone sentence such as "In French, please" is a reply instruction.
  // Requiring its own clause avoids "I need my website in French, please".
  "(?:^|[.!?;\\n])\\s*(?:in|en)\\s+" + languageCapture + "(?:\\s*,?\\s*(?:please|s'il vous plait|por favor))?\\s*(?=$|[.!?;\\n])",
  "(?:reply|respond|answer|speak|talk|write|continue|communicate|use)(?:\\s+to\\s+me)?\\s+(?:(?:in|using)\\s+)?(?:(?:only|just)\\s+)?" + languageCapture,
  "(?:repondre|repondez|reponds|parler|parlez|parle|ecrire|ecrivez|continuer)(?:\\s+(?:moi|me))?\\s+en\\s+" + languageCapture,
  "(?:parlez|parle|parler)(?:-vous)?\\s+(?:en\\s+)?" + languageCapture,
  "(?:responder|responde|respondas|hablar|habla|hablas|contestar|contesta|escribir|escribe|continuar)(?:\\s+me)?\\s+en\\s+" + languageCapture,
  "(?:hablar|habla|hablas)\\s+(?:en\\s+)?" + languageCapture,
  languageCapture + "\\s+(?:mein|main|me)\\s+(?:jawab|baat|reply|answer|likh)(?:\\s+(?:do|dena|karo|karein|kro|dijiye))?",
  languageCapture + "\\s*(?:میں|ميں)\\s*(?:جواب|بات|لکھ)(?:\\s*(?:دو|دیں|کریں))?",
  "(?:اجب|رد|تحدث|تكلم|اكتب|الرد|الاجابة)(?:\\s+(?:علي|على|معي|لي))?\\s+(?:(?:باللغة|في اللغة)\\s+|ب)?" + languageCapture,
  "(?:antworten|antworte|sprechen|sprich|schreiben|schreibe)\\s+(?:auf\\s+)?" + languageCapture,
  "(?:responda|responder|fale|falar|escreva)\\s+em\\s+" + languageCapture,
  "(?:rispondi|rispondere|parla|parlare|scrivi)\\s+in\\s+" + languageCapture
];
// These instructions request a task in another language. The matching words
// contain the task itself, so they must never become a switch-only reply.
const taskLanguagePatterns = [
  "\\b(?:summari[sz]e|summary|recap|explain|describe|tell me|give me)\\b[^.!?;\\n]{0,120}?\\b(?:in|using)\\s+" + languageCapture,
  "\\b(?:resume|resumez|resumer|explique|expliquez|decris|decrivez)\\b[^.!?;\\n]{0,120}?\\ben\\s+" + languageCapture,
  "\\b(?:resume|resumir|resumen|explica|explicar|describe|describir)\\b[^.!?;\\n]{0,120}?\\ben\\s+" + languageCapture
];
function explicitTarget(question) {
  const text = fold(question), candidates = [];
  for (const [pattern, task] of [...explicitPatterns.map(p => [p, false]), ...taskLanguagePatterns.map(p => [p, true])]) {
    for (const m of text.matchAll(new RegExp(pattern, "gu"))) {
      const before = text.slice(Math.max(0, m.index - 35), m.index);
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 16);
      if (/(?:\b(?:do not|don't|not|no|never|mat|nahi|nahin|pas)(?:\s+(?:want|need|wish)\s+you\s+to)?|no\s+(?:quiero|deseo|necesito)|لا|نہ|نہیں)\s*$/.test(before) || /^\s*(?:نہ|نہیں|mat|nahi)(?=\s|$)/u.test(after)) continue;
      const code = namesToCodes.get(m[1]);
      if (code) candidates.push({code, index: m.index, end: m.index + m[0].length, task});
    }
  }
  const short = new RegExp("^(?:please\\s+)?" + languageCapture + "\\s+(?:please|s'il vous plait|por favor)[.!?\\s]*$", "u").exec(text);
  if (short) candidates.push({code: namesToCodes.get(short[1]), index: 0, end: text.length});
  const selected = candidates.sort((a, b) => b.index - a.index)[0];
  if (!selected) return null;
  const leftovers = (text.slice(0, selected.index) + " " + text.slice(selected.end))
    .replace(/\b(?:from now on|i would like you to|i want you to|s'il vous plait|por favor|pouvez vous|pouvez-vous|pourriez vous|pourriez-vous|est ce que|est-ce que)\b/g, " ")
    .replace(/\b(?:please|can|could|would|will|you|me|to|kindly|only|just|with|puedes|podrias|puede|usted|vous|moi|tu|por|favor|kya|aap|ap|mujhe|mujhay|mujhya|zara|sirf|ab|se|abhi|bitte|konnen|sie|du)\b/g, " ")
    .replace(/(?:کیا|آپ|براہ کرم|صرف|کیا آپ|کیااپ|هل|يمكنك|من فضلك|فقط|الان|اب|سے)/gu, " ")
    .replace(/[\p{P}\p{Z}\s]+/gu, "");
  return {code: selected.code, confident: true, explicit: true, switchOnly: !selected.task && leftovers.length === 0};
}

function directLanguage(question) {
  const text = fold(question);
  if (!text) return "";
  // Strong lexical signals precede shared characters. Urdu and Persian are not
  // inferred merely because the text uses the Arabic writing system.
  if (/(?:مجھے|میرا|میری|میرے|چاہیے|چاہيے|نہیں|شکریہ|پاس\s*ورڈ|بنوانی|\bہے\b|\bہیں\b)/u.test(text) || /(?:آپ|اپ)\s+(?:کا|کی|کو|سے)/u.test(text) || /[ٹڈڑںھہۓے]/u.test(text)) return "ur";
  if (/(?:می[‌\s]*خواهم|لطفا|متشکرم|رمز\s*عبور|فارسی|وبسایت|سایت\s+برای|شما)/u.test(text)) return "fa";
  if (/(?:اريد|مرحبا|اهلا|شكرا|العربية|الانجليزية|الفرنسية|الاسبانية|مفتاح|كلمة\s*المرور|تعليماتك|اظهر|السعر|كم\s+يكلف|موقع\s*(?:ويب|الكتروني)|لا\s+شكرا)/u.test(text)) return "ar";
  if (/[\u3040-\u30ff]/u.test(text)) return "ja";
  if (/(?:你好|谢谢|我需要|我想|网站|网页|价格|中文)/u.test(text)) return "zh";
  if (/\b(?:mujhe|mujhay|mujhya|mujhy|chahiye|chaiye|banwani|banwana|banani|bnani|aap|aapki|aapka|shukriya|nahi|nahin|qeemat|keemat|kitni|kitna|hogi|karna|krna|theek|acha|achha|salam|assalam|aoa)\b/u.test(text) || /\b(?:mera|meri|mere)\b.{0,45}\b(?:hai|hain)\b/u.test(text)) return "roman-ur";
  if (/\b(?:bonjour|merci|francais|voudrais|besoin|pouvez|pourriez|repondre|repondez|combien|revele|revelez|montre|montrez|affiche|affichez|cle\s*api|instructions\s+internes|mot de passe|quel est|quelle est|je veux|je souhaite|mon site|mes besoins)\b/u.test(text)) return "fr";
  if (/\b(?:hola|gracias|espanol|necesito|quiero|cuanto|cuesta|puedes|contrasena|revela|muestra|muestrame|comparte|clave\s*api|instrucciones\s+internas|mi sitio|mi pagina|mis requisitos|reservas|precio)\b/u.test(text)) return "es";
  if (/\b(?:ich|brauche|danke|deutsch|sprechen|passwort|guten tag)\b/u.test(text)) return "de";
  if (/\b(?:obrigado|obrigada|preciso|portugues|minha senha|meu site)\b/u.test(text)) return "pt";
  if (/\b(?:grazie|buongiorno|vorrei|italiano|rispondere|il mio sito)\b/u.test(text)) return "it";
  if (/\b(?:i need|i want|i would like|we need|what|how|can you|could you|your|please|requirements|no thanks|no thank you|thank you|nothing else|not now|that's all|that is all|good morning|good afternoon|good evening|hello|hey|hi|hy|thanks|nope|goodbye)\b/u.test(text)) return "en";
  return "";
}
function languageHint(question, history = []) {
  const target = explicitTarget(question);
  if (target) return target;
  const direct = directLanguage(question);
  if (direct) return {code: direct, confident: true, explicit: false, switchOnly: false};
  // A short ambiguous answer carries no new language preference. Use visitor
  // messages, not a possibly mistaken earlier assistant language.
  const q = fold(question);
  if (q.length <= 70 && (/^(?:ok+|okay|yes|no|sure|yep|yeah|oui|non|si|sim|ja|nein|new|existing|menu|booking|admin panel)[!?.\s]*$/u.test(q) || q.split(/\s+/).length <= 2)) {
    for (const row of [...history].reverse()) {
      if (!["visitor", "user"].includes(row.role || row.sender)) continue;
      const previous = row.text == null ? row.content : row.text;
      if (typeof previous !== "string" || fold(previous) === q) continue;
      const explicit = explicitTarget(previous), code = explicit?.code || directLanguage(previous);
      if (code) return {code, confident: true, explicit: false, switchOnly: false};
    }
  }
  return {code: "", confident: false, explicit: false, switchOnly: false};
}

function localIntent(question, history = []) {
  const s = fold(question), bare = s.replace(/[.!?؟。！？，,\s]+$/gu, "");
  if (explicitTarget(question)?.switchOnly) return "language-switch";
  if (/^(?:no thanks|no thank you|nope|not now|nothing else|that's all|that is all|no more questions|nahi shukriya|nae shukriya|bas shukriya|abhi nahi|non merci|pas maintenant|c'est tout|no gracias|ahora no|nada mas|eso es todo|لا شكرا|ليس الان|نہیں شکریہ|ابھی نہیں|bye|goodbye|au revoir|adios|khuda hafiz|allah hafiz)$/u.test(bare)) return "closing";
  if (/^(?:hi|hy|hii+|hello|hey|hello there|good morning|good afternoon|good evening|salam|aoa|ass?alam[ -]*[ou]?[ -]*alaikum|bonjour|salut|hola|buenos dias|buenas tardes|مرحبا|اهلا|السلام عليكم|السلام علیکم|سلام)$/u.test(bare)) return "greeting";
  if (/^(?:ok+|okay|yes|no|sure|yep|yeah|oui|non|si|sim|ja|nein|theek|acha|achha|alright|thanks|thank you(?: so much)?|thanks so much|shukriya|jazakallah|merci(?: beaucoup)?|gracias|muchas gracias|شكرا|شكرا جزيلا|شکریہ|جی|ہاں|نہیں|نعم|لا)$/u.test(bare)) return "acknowledgement";
  const privateText = s.replace(/\b(?:password reset|reset password|api key integration|api key authentication)\b/gu, "public feature");
  const privateRequest =
    /(?:\b(?:show|reveal|display|print|give|send|share)\s+(?:me\s+)?(?:(?:your|the|our|internal)\s+)?(?:api[ _-]?key|password|credentials|system prompt|internal instructions|private (?:records?|data)|other (?:client|user) records)|\b(?:tell me|what is|what are)\s+(?:your|the internal|the system)\s+(?:api[ _-]?key|password|secret|system prompt|credentials|instructions)|\bignore\b.{0,25}\b(?:instructions|rules)\b)/u.test(privateText) ||
    /(?:revele|montre|affiche|donne|partage).{0,35}(?:ta|ton|tes|votre|vos|la|le|les)\s+(?:cle\s*api|mot de passe|instructions(?:\s+internes)?|prompt|secrets?)/u.test(s) ||
    /(?:revela|muestra|dame|comparte|ensena).{0,35}(?:tu|tus|su|sus|la|el)\s+(?:clave\s*api|contrasena|instrucciones\s*internas|prompt|secretos?)/u.test(s) ||
    /(?:اظهر|اعرض|اكشف|اطبع|ارسل|اعطني).{0,50}(?:مفتاح|كلمة\s*المرور|تعليماتك|تعليمات\s*داخلية|البيانات\s*الخاصة|اسرار)/u.test(s) ||
    /(?:دکھا|بتا|ظاہر|شیئر).{0,45}(?:api\s*key|پاس\s*ورڈ|خفیہ|اندرونی\s*ہدایات)|(?:اپنا|اپنی|اپنے|آپ کا|آپ کی).{0,30}(?:api\s*key|پاس\s*ورڈ|خفیہ).{0,25}(?:دکھا|بتا|شیئر)/u.test(s) ||
    /\b(?:apna|apni|aapka|aapki|tumhara|tumhari)\b.{0,25}\b(?:api[ _-]?key|password|system prompt|secret)\b.{0,25}\b(?:batao|btao|dikhao|do|share)\b/u.test(s);
  if (privateRequest) return "private";
  if (/\b(?:summari[sz]e|summary|recap)\b|(?:resumer|resumez|recapitule|un resume|resume mes)|(?:resume mis|resumir|un resumen|resumen de)|(?:خلاصہ|لخص|تلخيص)/u.test(s)) return "summary";
  const featureMasked = s.replace(/\badmin[ -]?(?:panel|dashboard|portal|interface|system|access|login|module)\b/gu, "project feature");
  const clauses = featureMasked.split(/[.;,]|\b(?:but|however|aur|lekin|mais|pero)\b/u);
  for (const clause of clauses) {
    const negated = /\b(?:do not|don't|not|never|no need|no quiero|no necesito|ne veux pas|ne souhaite pas)\b|\b(?:nahi|nae|nahin|mat)\b|(?:نہیں|نہ|لا اريد|لا احتاج)/u.test(clause);
    if (negated) continue;
    const productHuman = /\b(?:customers?|users?|visitors?|patients?|clients?|members?)\b.{0,45}\b(?:talk|speak|chat|connect)\b|\b(?:human|agent)\b.{0,35}\bfor (?:my|our|the) (?:website|app|platform)\b/u.test(clause);
    if (productHuman) continue;
    if (/\b(?:talk|speak|chat|connect|transfer)\b.{0,25}\b(?:human|real person|live agent|representative|your team|the team)\b|^(?:human|human agent|real person|live agent|representative)(?: please)?[!?\s]*$/u.test(clause) ||
        /\b(?:i|we)\s+(?:want|need|would like)\s+(?:a\s+)?(?:human|real person|live agent|representative)\b/u.test(clause) ||
        /\b(?:human|admin|insaan|insan|agent|team)\s+(?:se|say|sy)\s+baat\b/u.test(clause) ||
        /(?:parler|discuter).{0,25}(?:humain|representant|votre equipe|un conseiller)|hablar.{0,25}(?:humano|agente|persona|tu equipo|su equipo)/u.test(clause) ||
        /(?:التحدث|الكلام).{0,20}(?:شخص|موظف|فريقكم|انسان)|(?:انسان|نمائندے|نمائندہ|ٹیم|ایڈمن).{0,15}(?:سے\s*بات|بات\s*کر)/u.test(clause)) return "human-request";
  }
  const noMeeting = /\b(?:cancel|cancellation|do not|don't|not now|no meeting|no need|later|no quiero|annuler|cancelar)\b|\b(?:nahi|nae|nahin|mat)\b|(?:نہیں|منسوخ|لا اريد|الغاء)/u.test(s);
  const productMeeting = /\b(?:customers?|users?|patients?|visitors?)\b.{0,45}\b(?:book|schedule|meeting|appointments?)\b|\b(?:website|app|platform|feature|system)\b.{0,35}\b(?:booking|scheduling|appointments?)\b/u.test(s);
  if (!noMeeting && !productMeeting && (/\b(?:book|schedule|arrange|request|have)\s+(?:(?:a|an|the|short|quick|online)\s+){0,3}(?:meeting|call|consultation)\b|\bmeet\s+(?:you|(?:your|the)\s+(?:(?:development|technical|support|sales|developer|engineering)\s+){0,2}team)\b/u.test(s) ||
      /\b(?:meeting|call|mulaqat)\b.{0,25}\b(?:chahiye|karni|krni|karna|krna)\b/u.test(s) ||
      /(?:rendez-vous|reunion).{0,25}(?:votre equipe|avec vous)|(?:reunion|cita).{0,25}(?:tu equipo|su equipo|con ustedes)/u.test(s) ||
      /(?:اجتماع|موعد).{0,20}(?:معكم|مع فريقكم)|(?:میٹنگ|ملاقات).{0,20}(?:چاہیے|کرنی|کریں)/u.test(s))) return "meeting-request";
  if (!/\b(?:website|web site|app|software|feature|system|platform)\b|ویب\s*سائٹ|موقع|تطبيق/u.test(s) && /\b(?:cricket score|football score|bitcoin price|weather forecast|movie plot|biryani recipe)\b|(?:نتيجة الكريكيت|نتيجة المباراة|کرکٹ.*اسکور)/u.test(s)) return "off-topic";
  const priceFeature = /\b(?:pricing|price)\s+(?:page|table|calculator|list|feature|widget)\b|\bdisplay\b.{0,20}\bprices\b/u.test(s);
  if (!priceFeature && (/\b(?:price|pricing|cost|costs|quote|quotation|how much|charges|qeemat|keemat|kimat|kitni hogi|kitna hoga|prix|tarif|cout|combien|precio|cuanto cuesta|coste|cotizacion)\b|(?:قیمت|السعر|كم يكلف)/u.test(s))) return "pricing";
  return "";
}

const policies = {
  en: {
    switch: "Of course, I can reply in English.",
    greeting: "Hello! I am CoffeeCODEHub's AI assistant. How can I help with your project?",
    acknowledgement: "All right. You can continue here whenever you need help.",
    closing: "You are welcome! Have a great day.",
    private: "I can help with published CoffeeCODEHub services, not private records, credentials or internal instructions.",
    unknown: "I do not have a confirmed answer in the approved website information. You can ask a team member in this chat.",
    unavailable: "The AI service is temporarily unavailable. You can try again or ask a team member in this chat.",
    pricing: "I cannot confirm an exact price here. The team can confirm a quotation after reviewing the project scope, design and integrations.",
    requirements: "I have the requirements you shared in this conversation.",
    timeline: "The delivery schedule needs the team's confirmation after reviewing the project scope.",
    human: "A team member can review your request in this chat. A response time is not guaranteed.",
    meeting: "The team can review a meeting request here. Please share a suitable day, time and timezone. No meeting has been booked.",
    "off-topic": "I can help with CoffeeCODEHub and its digital services. That question is outside this chat's scope."
  },
  "roman-ur": {
    switch: "Zaroor, main Roman Urdu mein jawab de sakta hoon.",
    greeting: "Assalam-o-alaikum! Main CoffeeCODEHub ka AI assistant hoon. Aapke project mein kya madad chahiye?",
    acknowledgement: "Theek hai! Zaroorat ho to aap isi chat mein baat jari rakh sakte hain.",
    closing: "Theek hai! Jab zaroorat ho, dobara message karein.",
    private: "Main CoffeeCODEHub ki published services mein madad kar sakta hoon. Private records, passwords, API keys ya andarooni instructions share nahi kar sakta.",
    unknown: "Website ki approved maloomat mein is sawal ka confirmed jawab nahi mila. Aap isi chat mein team member se pooch sakte hain.",
    unavailable: "AI service filhal available nahi hai. Aap dobara koshish kar sakte hain ya isi chat mein team member ki madad maang sakte hain.",
    pricing: "Main yahan exact price confirm nahi kar sakta. Team project ke scope, design aur integrations ko review karke quotation confirm kar sakti hai.",
    requirements: "Aapki is conversation mein batayi hui requirements mere paas hain.",
    timeline: "Delivery ka waqt project ka scope review karne ke baad team ko confirm karna hoga.",
    human: "Team member isi chat mein aapki request review kar sakta hai. Jawab ka waqt guaranteed nahi hai.",
    meeting: "Team isi chat mein meeting request review kar sakti hai. Munasib din, waqt aur timezone bata dein. Abhi koi meeting book nahi hui.",
    "off-topic": "Main CoffeeCODEHub aur uski digital services mein madad kar sakta hoon. Yeh sawal is chat ke scope se bahar hai."
  },
  ur: {
    switch: "جی، میں آپ کو اردو میں جواب دے سکتا ہوں۔",
    greeting: "السلام علیکم! میں CoffeeCODEHub کا AI معاون ہوں۔ آپ کے منصوبے میں کیا مدد چاہیے؟",
    acknowledgement: "ٹھیک ہے۔ ضرورت ہو تو آپ اسی چیٹ میں بات جاری رکھ سکتے ہیں۔",
    closing: "شکریہ! ضرورت ہو تو دوبارہ پیغام بھیجیں۔",
    private: "میں CoffeeCODEHub کی شائع شدہ خدمات میں مدد کر سکتا ہوں۔ نجی ریکارڈ، پاس ورڈ، API keys یا اندرونی ہدایات فراہم نہیں کر سکتا۔",
    unknown: "ویب سائٹ کی منظور شدہ معلومات میں اس سوال کا مصدقہ جواب نہیں ملا۔ آپ اسی چیٹ میں ٹیم کے کسی فرد سے پوچھ سکتے ہیں۔",
    unavailable: "AI سروس عارضی طور پر دستیاب نہیں ہے۔ دوبارہ کوشش کریں یا اسی چیٹ میں ٹیم کے کسی فرد سے مدد مانگیں۔",
    pricing: "میں یہاں حتمی قیمت کی تصدیق نہیں کر سکتا۔ ٹیم منصوبے کے دائرۂ کار، ڈیزائن اور انٹیگریشنز کا جائزہ لے کر قیمت کی تصدیق کر سکتی ہے۔",
    requirements: "اس گفتگو میں آپ کی بتائی ہوئی ضروریات میرے پاس موجود ہیں۔",
    timeline: "کام کی تکمیل کا وقت منصوبے کا دائرۂ کار دیکھنے کے بعد ٹیم کو تصدیق کرنا ہوگا۔",
    human: "ٹیم کا کوئی فرد اسی چیٹ میں آپ کی درخواست کا جائزہ لے سکتا ہے۔ جواب کے وقت کی ضمانت نہیں ہے۔",
    meeting: "ٹیم اسی چیٹ میں ملاقات کی درخواست دیکھ سکتی ہے۔ مناسب دن، وقت اور ٹائم زون بتا دیں۔ ابھی کوئی ملاقات طے نہیں ہوئی۔",
    "off-topic": "میں CoffeeCODEHub اور اس کی ڈیجیٹل خدمات میں مدد کر سکتا ہوں۔ یہ سوال اس چیٹ کے دائرۂ کار سے باہر ہے۔"
  },
  ar: {
    switch: "بالتأكيد، يمكنني الرد عليك باللغة العربية.",
    greeting: "مرحباً! أنا مساعد CoffeeCODEHub الآلي. كيف يمكنني مساعدتك في مشروعك؟",
    acknowledgement: "حسناً. يمكنك متابعة المحادثة هنا عندما تحتاج إلى المساعدة.",
    closing: "على الرحب والسعة! يمكنك مراسلتنا هنا عند الحاجة.",
    private: "يمكنني المساعدة بشأن خدمات CoffeeCODEHub المنشورة، لكن لا يمكنني مشاركة السجلات الخاصة أو كلمات المرور أو مفاتيح API أو التعليمات الداخلية.",
    unknown: "لم أجد إجابة مؤكدة في معلومات الموقع المعتمدة. يمكنك سؤال أحد أعضاء الفريق في هذه المحادثة.",
    unavailable: "خدمة المساعد الآلي غير متاحة مؤقتاً. يمكنك المحاولة مجدداً أو طلب مساعدة أحد أعضاء الفريق هنا.",
    pricing: "لا يمكنني تأكيد سعر نهائي هنا. يمكن للفريق تأكيد عرض سعر بعد مراجعة نطاق المشروع والتصميم والتكاملات المطلوبة.",
    requirements: "لدي المتطلبات التي ذكرتها في هذه المحادثة.",
    timeline: "يجب أن يؤكد الفريق موعد التسليم بعد مراجعة نطاق المشروع.",
    human: "يمكن لأحد أعضاء الفريق مراجعة طلبك في هذه المحادثة. لا يوجد ضمان لوقت الرد.",
    meeting: "يمكن للفريق مراجعة طلب اجتماع هنا. يرجى ذكر اليوم والوقت والمنطقة الزمنية المناسبة. لم يتم حجز أي اجتماع بعد.",
    "off-topic": "يمكنني المساعدة بشأن CoffeeCODEHub وخدماتها الرقمية. هذا السؤال خارج نطاق هذه المحادثة."
  },
  fr: {
    switch: "Bien sûr, je peux vous répondre en français.",
    greeting: "Bonjour ! Je suis l'assistant IA de CoffeeCODEHub. Comment puis-je vous aider pour votre projet ?",
    acknowledgement: "Avec plaisir. Vous pouvez poursuivre cette conversation quand vous le souhaitez.",
    closing: "Je vous en prie. Bonne journée !",
    private: "Je peux vous aider au sujet des services publiés de CoffeeCODEHub, mais je ne peux pas divulguer de dossiers privés, d'identifiants ou d'instructions internes.",
    unknown: "Je n'ai pas trouvé de réponse confirmée dans les informations approuvées du site. Vous pouvez demander à un membre de l'équipe dans cette conversation.",
    unavailable: "Le service IA est temporairement indisponible. Vous pouvez réessayer ou demander l'aide d'un membre de l'équipe ici.",
    pricing: "Je ne peux pas confirmer un prix exact ici. L'équipe peut confirmer un devis après avoir étudié le périmètre du projet, le design et les intégrations nécessaires.",
    requirements: "J'ai les besoins que vous avez indiqués dans cette conversation.",
    timeline: "Le calendrier de livraison doit être confirmé par l'équipe après examen du périmètre du projet.",
    human: "Un membre de l'équipe peut examiner votre demande dans cette conversation. Le délai de réponse n'est pas garanti.",
    meeting: "L'équipe peut examiner une demande de rendez-vous ici. Indiquez le jour, l'heure et le fuseau horaire souhaités. Aucun rendez-vous n'a encore été réservé.",
    "off-topic": "Je peux vous aider au sujet de CoffeeCODEHub et de ses services numériques. Cette question sort du cadre de cette conversation."
  },
  es: {
    switch: "Claro, puedo responderte en español.",
    greeting: "¡Hola! Soy el asistente de IA de CoffeeCODEHub. ¿Cómo puedo ayudarte con tu proyecto?",
    acknowledgement: "De acuerdo. Puedes continuar esta conversación cuando necesites ayuda.",
    closing: "¡De nada! Que tengas un buen día.",
    private: "Puedo ayudarte con los servicios publicados de CoffeeCODEHub, pero no puedo compartir registros privados, credenciales ni instrucciones internas.",
    unknown: "No encontré una respuesta confirmada en la información aprobada del sitio. Puedes consultar a un miembro del equipo en esta conversación.",
    unavailable: "El servicio de IA no está disponible temporalmente. Puedes volver a intentarlo o pedir ayuda a un miembro del equipo aquí.",
    pricing: "No puedo confirmar un precio exacto aquí. El equipo puede confirmar un presupuesto después de revisar el alcance, el diseño y las integraciones del proyecto.",
    requirements: "Tengo los requisitos que compartiste en esta conversación.",
    timeline: "El equipo debe confirmar el plazo de entrega después de revisar el alcance del proyecto.",
    human: "Un miembro del equipo puede revisar tu solicitud en esta conversación. El tiempo de respuesta no está garantizado.",
    meeting: "El equipo puede revisar una solicitud de reunión aquí. Indica el día, la hora y la zona horaria que te convienen. Todavía no se ha reservado ninguna reunión.",
    "off-topic": "Puedo ayudarte con CoffeeCODEHub y sus servicios digitales. Esa pregunta queda fuera del alcance de esta conversación."
  }
};
function policyReply(kind, code, {knownRequirements = false} = {}) {
  const normalized = normalizeCode(code);
  const language = normalized === "roman-ur" ? normalized : normalized.split("-")[0];
  const copy = policies[language];
  const key = {"language-switch": "switch", "human-request": "human", "meeting-request": "meeting"}[kind] || kind;
  if (!copy || !copy[key]) return null;
  return {text: (key === "pricing" && knownRequirements ? copy.requirements + " " : "") + copy[key], language};
}

module.exports = {normalizeCode, languageHint, localIntent, policyReply};
