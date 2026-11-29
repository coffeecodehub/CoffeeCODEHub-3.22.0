'use strict';

// Reviewed transactional email text, not a general-purpose translation engine.
// Slot labels and their stored display strings stay unchanged for BOOK verification.
const {languageHint, normalizeCode} = require('../supportLanguages');
const supported = new Set(['en', 'roman-ur', 'ur', 'ar', 'fr', 'es']);
const fold = value => String(value || '').normalize('NFKC').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").toLowerCase();
function baseCode(value) {
  const code = normalizeCode(value);
  return code === 'roman-ur' ? code : code.split('-')[0];
}
function lexicalHint(text) {
  const value = fold(text);
  if (/reunión/iu.test(String(text || ''))) return 'es';
  if (/réunion/iu.test(String(text || ''))) return 'fr';
  if (/\b(?:rendez-vous|reunion|desabonner|desinscrire|ne me contactez|votre equipe)\b/u.test(value)) return 'fr';
  if (/\b(?:reunion|cita|darme de baja|no me contacten|su equipo|tu equipo)\b/u.test(value)) return 'es';
  if (/(?:هل يمكن|ارغب|معكم|فريقكم|لا ترسل|الغاء الاشتراك)/u.test(value)) return 'ar';
  return '';
}
function language(text, history = [], fallbackText = '') {
  const normalized = String(text || '').trim();
  const booking = /^(?:please\s+)?book\s+(?:slot\s+)?[ABC]\s*[.!]?\s*(?:thanks[.!]?)?$/i.test(normalized);
  const direct = booking ? {code: ''} : languageHint(normalized, []);
  let selected = direct.code || lexicalHint(normalized);
  const unknownScript = /[^\p{Script=Latin}\p{Number}\p{Punctuation}\p{Separator}\p{Symbol}\s]/u.test(normalized);
  if (!selected && unknownScript) return null;
  if (!selected) {
    const previous = history.filter(m => ['visitor', 'user'].includes(m.role || m.sender));
    // BOOK is a protocol token, not a new preference for English. Short replies
    // and unclear phrasing retain the last meaningful customer language.
    for (const row of [...previous].reverse()) {
      const value = row.text == null ? row.content : row.text;
      selected = languageHint(value, []).code || lexicalHint(value);
      if (selected) break;
    }
  }
  if (!selected) selected = languageHint(fallbackText, []).code || lexicalHint(fallbackText);
  if (selected) {
    const code = baseCode(selected);
    return supported.has(code) ? code : null;
  }
  // Do not label an unknown writing system English/Urdu. A team member handles
  // templates for an unsupported language; ambiguous Latin text defaults to English.
  return 'en';
}

const catalog = {
  en: {
    slots: (minutes, zone) => `Thank you. Here are available ${minutes}-minute consultation slots, shown in ${zone}:`,
    choose: labels => `Reply with ${labels.join(' or ')} to confirm your preferred slot. If this is not your timezone, tell us and a team member will help. Availability will be checked again before booking; these choices are time-limited.`,
    booked: (display, zone) => `Your consultation is booked for ${display} (${zone}). The calendar invitation has been requested.`,
    link: 'Meeting/calendar details: ', pending: 'The calendar invitation contains the event details; a video link may still be processing.',
    changes: 'Please reply here if you need a change. No project price or delivery commitment is implied by this consultation.',
    followup: 'Hello,\n\nFollowing up on my earlier message. Is improving your online customer experience a current priority? No problem if it is not; reply STOP to stop further messages.',
    disclosure: 'AI-assisted business communication', unsubscribe: url => `To stop messages, reply STOP or use ${url}`
  },
  'roman-ur': {
    slots: (minutes, zone) => `Shukriya. ${minutes} minute ki mulaqat ke liye yeh waqt available hain. Tamam waqt ${zone} ke mutabiq hain:`,
    choose: labels => `Apna pasandeeda waqt confirm karne ke liye ${labels.join(' ya ')} likh kar jawab dein. Agar aapka timezone mukhtalif hai to bata dein, team madad karegi. Booking se pehle availability dobara check hogi; yeh options mehdood waqt ke liye hain.`,
    booked: (display, zone) => `Aapki mulaqat ${display} (${zone}) ke liye book ho gayi hai. Calendar invitation bhejne ki request ki gayi hai.`,
    link: 'Meeting/calendar ki tafseel: ', pending: 'Calendar invitation mein mulaqat ki tafseel hai; video link abhi tayyar ho raha ho sakta hai.',
    changes: 'Tabdeeli chahiye ho to isi email ka jawab dein. Is mulaqat se project ki price ya delivery ka koi wada nahi hota.',
    followup: 'Assalam-o-alaikum,\n\nApne pichhle paigham ke hawale se pooch raha hoon: kya apne customers ka online tajurba behtar banana filhal aapki zaroorat hai? Agar nahi, to mazeed emails rokne ke liye STOP likh kar jawab dein.',
    disclosure: 'AI ki madad se karobari paigham', unsubscribe: url => `Paighamat rokne ke liye STOP likh kar jawab dein ya yeh link kholein: ${url}`
  },
  ur: {
    slots: (minutes, zone) => `شکریہ۔ ${minutes} منٹ کی ملاقات کے لیے یہ اوقات دستیاب ہیں۔ تمام اوقات ${zone} کے مطابق ہیں:`,
    choose: labels => `اپنا پسندیدہ وقت منتخب کرنے کے لیے ${labels.join(' یا ')} لکھ کر جواب دیں۔ اگر آپ کا ٹائم زون مختلف ہے تو بتا دیں، ٹیم مدد کرے گی۔ بکنگ سے پہلے دستیابی دوبارہ چیک ہوگی؛ یہ اختیارات محدود وقت کے لیے ہیں۔`,
    booked: (display, zone) => `آپ کی ملاقات ${display} (${zone}) کے لیے بک ہو گئی ہے۔ کیلنڈر دعوت بھیجنے کی درخواست کی گئی ہے۔`,
    link: 'ملاقات اور کیلنڈر کی تفصیل: ', pending: 'کیلنڈر دعوت میں ملاقات کی تفصیل ہے؛ ویڈیو لنک کی تیاری ابھی جاری ہو سکتی ہے۔',
    changes: 'تبدیلی چاہیے تو اسی ای میل کا جواب دیں۔ اس ملاقات سے منصوبے کی قیمت یا تکمیل کے وقت کا کوئی وعدہ نہیں ہوتا۔',
    followup: 'السلام علیکم،\n\nاپنے پچھلے پیغام کے حوالے سے پوچھ رہا ہوں: کیا صارفین کا آن لائن تجربہ بہتر بنانا فی الحال آپ کی ضرورت ہے؟ اگر نہیں تو مزید پیغامات روکنے کے لیے STOP لکھ کر جواب دیں۔',
    disclosure: 'AI کی مدد سے کاروباری پیغام', unsubscribe: url => `پیغامات روکنے کے لیے STOP لکھ کر جواب دیں یا یہ لنک کھولیں: ${url}`
  },
  ar: {
    slots: (minutes, zone) => `شكراً لك. هذه أوقات متاحة لاستشارة مدتها ${minutes} دقيقة، حسب المنطقة الزمنية ${zone}:`,
    choose: labels => `أجب بعبارة ${labels.join(' أو ')} لتأكيد الوقت المفضل. إذا كانت منطقتك الزمنية مختلفة فأخبرنا ليساعدك الفريق. سنتحقق من التوافر مجدداً قبل الحجز؛ هذه الخيارات صالحة لمدة محدودة.`,
    booked: (display, zone) => `تم حجز استشارتك في ${display} (${zone}). تم طلب إرسال دعوة التقويم.`,
    link: 'تفاصيل الاجتماع والتقويم: ', pending: 'تتضمن دعوة التقويم تفاصيل الموعد؛ قد يكون رابط الفيديو قيد الإعداد.',
    changes: 'يرجى الرد هنا إذا احتجت إلى تغيير. لا تعني هذه الاستشارة التزاماً بسعر المشروع أو موعد تسليمه.',
    followup: 'مرحباً،\n\nأتابع رسالتي السابقة. هل تحسين تجربة عملائك عبر الإنترنت من أولوياتك حالياً؟ إن لم يكن كذلك، أجب بكلمة STOP لإيقاف الرسائل.',
    disclosure: 'تواصل تجاري بمساعدة الذكاء الاصطناعي', unsubscribe: url => `لإيقاف الرسائل، أجب بكلمة STOP أو استخدم الرابط: ${url}`
  },
  fr: {
    slots: (minutes, zone) => `Merci. Voici les créneaux disponibles pour une consultation de ${minutes} minutes, dans le fuseau horaire ${zone} :`,
    choose: labels => `Répondez ${labels.join(' ou ')} pour confirmer votre choix. Si votre fuseau horaire est différent, signalez-le à notre équipe. La disponibilité sera vérifiée avant la réservation ; ces options sont valables pendant une durée limitée.`,
    booked: (display, zone) => `Votre consultation est réservée pour ${display} (${zone}). L'envoi de l'invitation calendrier a été demandé.`,
    link: 'Détails de la réunion et du calendrier : ', pending: "L'invitation calendrier contient les détails ; le lien vidéo peut encore être en cours de préparation.",
    changes: 'Répondez ici si vous souhaitez un changement. Cette consultation ne constitue aucun engagement sur le prix ou le délai du projet.',
    followup: "Bonjour,\n\nJe reviens sur mon précédent message. Améliorer l'expérience de vos clients en ligne est-il une priorité actuellement ? Sinon, répondez STOP pour ne plus recevoir de messages.",
    disclosure: "Communication professionnelle assistée par l'IA", unsubscribe: url => `Pour arrêter les messages, répondez STOP ou utilisez ce lien : ${url}`
  },
  es: {
    slots: (minutes, zone) => `Gracias. Estos son los horarios disponibles para una consulta de ${minutes} minutos, en la zona horaria ${zone}:`,
    choose: labels => `Responde ${labels.join(' o ')} para confirmar tu elección. Si tu zona horaria es diferente, avisa a nuestro equipo. Comprobaremos la disponibilidad antes de reservar; estas opciones tienen una validez limitada.`,
    booked: (display, zone) => `Tu consulta está reservada para ${display} (${zone}). Se ha solicitado el envío de la invitación del calendario.`,
    link: 'Detalles de la reunión y del calendario: ', pending: 'La invitación del calendario contiene los detalles; el enlace de vídeo puede estar todavía en preparación.',
    changes: 'Responde aquí si necesitas un cambio. Esta consulta no supone ningún compromiso sobre el precio o el plazo del proyecto.',
    followup: 'Hola,\n\nRetomo mi mensaje anterior. ¿Mejorar la experiencia de tus clientes en línea es una prioridad actualmente? Si no lo es, responde STOP para dejar de recibir mensajes.',
    disclosure: 'Comunicación comercial asistida por IA', unsubscribe: url => `Para dejar de recibir mensajes, responde STOP o usa este enlace: ${url}`
  }
};
function copy(code) { return catalog[baseCode(code)] || null; }
function slotOffer(code, {minutes, zone, choices}) {
  const row = copy(code); if (!row) return null;
  return `${row.slots(minutes, zone)}\n\n${choices.map(choice => `${choice.label}: ${choice.display}`).join('\n')}\n\n${row.choose(choices.map(choice => 'BOOK ' + choice.label))}`;
}
function bookingConfirmation(code, {display, zone, link}) {
  const row = copy(code); if (!row) return null;
  return `${row.booked(display, zone)}\n\n${link ? row.link + link : row.pending}\n\n${row.changes}`;
}
function followup(code) { return copy(code)?.followup || null; }
function footer(code, {sender, postalAddress, website, unsubscribe}) {
  const row = copy(code) || catalog.en;
  return `—\n${sender} · ${row.disclosure}\n${postalAddress}\n${website}\n${row.unsubscribe(unsubscribe)}`;
}
module.exports = {supported, language, slotOffer, bookingConfirmation, followup, footer};
