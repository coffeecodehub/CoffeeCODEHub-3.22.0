'use strict';
// Deterministic boundaries: untrusted websites, email bodies and model output never grant permissions.
const crypto = require('node:crypto');
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?\.[a-z]{2,63}$/i;
function error(message,status=422){return Object.assign(new Error(message),{status});}
function email(value){const s=String(value||'').trim().toLowerCase();if(s.length>254||!EMAIL.test(s)||/[\r\n\s<>]/.test(s))throw error('Enter one valid email address, not a display name or list.');return s;}
function text(value,max=2000){return String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,max);}
function zone(value){try{new Intl.DateTimeFormat('en',{timeZone:value}).format(new Date());return value;}catch{throw error('Use a valid IANA timezone, such as Asia/Karachi or Europe/London.');}}
function localParts(date,timeZone){const out={};for(const p of new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date))out[p.type]=p.value;return out;}
function dayKey(date,timeZone){const p=localParts(date,timeZone);return `${p.year}-${p.month}-${p.day}`;}
function inWindow(now,timeZone,start=9,end=17,days=[1,2,3,4,5]){const p=localParts(now,timeZone),weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday);return days.includes(weekday)&&Number(p.hour)>=start&&Number(p.hour)<end;}
function runtimeMode(env=process.env){return ['simulation','live'].includes(env.CCH_AUTOPILOT_MODE)?env.CCH_AUTOPILOT_MODE:'off';}
function liveEnabled(env=process.env){return runtimeMode(env)==='live'&&env.CCH_AUTOPILOT_ALLOW_SEND==='true'&&env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS!=='true';}
function assertLive(env=process.env){if(!liveEnabled(env))throw error('Live external actions are locked by environment. Use simulation or complete deployment checks.',409);}
function tokenHash(s){return crypto.createHash('sha256').update(s).digest('hex');}
function safeEqual(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}
const DEFAULTS={key:'global',paused:true,revision:1,senderName:'CoffeeCODEHub',postalAddress:'',websiteUrl:'https://www.coffeecodehub.com/',teamTimezone:'Asia/Karachi',calendarId:'primary',meetingMinutes:30,bufferMinutes:15,workingStart:10,workingEnd:18,workingDays:[1,2,3,4,5],dailyLimit:10,minGapMinutes:10,followupDays:4,maxFollowups:1,maxMeetingsPerDay:3,autoReplies:true,autoBook:false,policyConfirmed:false,approvalPhrase:'',lastError:''};
function validateSettings(body,current=DEFAULTS){
 const out={...current};for(const k of ['senderName','postalAddress'])out[k]=text(body[k]??out[k],k==='postalAddress'?500:100);
 if(/[\r\n]/.test(out.senderName))throw error('Sender name must be one line.');
 if(body.websiteUrl!==undefined){const u=new URL(body.websiteUrl);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw error('Company website must be an HTTPS URL without credentials.');out.websiteUrl=u.href;}
 if(body.teamTimezone!==undefined)out.teamTimezone=zone(body.teamTimezone);
 if(body.calendarId!==undefined){out.calendarId=text(body.calendarId,254);if(!out.calendarId)throw error('Calendar ID is required.');}
 const ranges={meetingMinutes:[15,60],bufferMinutes:[0,60],workingStart:[0,22],workingEnd:[1,24],dailyLimit:[1,50],minGapMinutes:[2,1440],followupDays:[2,30],maxFollowups:[0,2],maxMeetingsPerDay:[1,12]};
 for(const [k,[lo,hi]] of Object.entries(ranges))if(body[k]!==undefined){if(!Number.isInteger(body[k])||body[k]<lo||body[k]>hi)throw error(`${k} must be an integer between ${lo} and ${hi}.`);out[k]=body[k];}
 if(out.workingEnd<=out.workingStart)throw error('Working end must be after working start.');
 if(body.workingDays!==undefined){if(!Array.isArray(body.workingDays)||!body.workingDays.length||body.workingDays.some(x=>!Number.isInteger(x)||x<0||x>6))throw error('Choose valid working weekdays.');out.workingDays=[...new Set(body.workingDays)];}
 for(const k of ['autoReplies','autoBook'])if(body[k]!==undefined){if(typeof body[k]!=='boolean')throw error(`${k} must be boolean.`);out[k]=body[k];}
 // Every edit revokes prior activation, to prevent stale approvals authorising a changed policy.
 out.paused=true;out.policyConfirmed=false;out.approvalPhrase='';return out;
}
function eligible(contact,company,now=new Date()){
 if(!contact||!company||company.status==='do-not-contact')return 'Business/contact unavailable or excluded.';
 if(contact.suppressedAt)return 'Recipient is suppressed.';
 if(!['opt-in','requested-contact','existing-client'].includes(contact.permission?.basis))return 'Recorded outreach permission is required. A public email is not consent.';
 if(!contact.permission?.evidence||contact.permission.evidence.length<12||!contact.permission.confirmedAt)return 'Document the source of permission.';
 if(contact.verification?.status!=='confirmed'||!contact.verification.evidence||!contact.verification.checkedAt)return 'Contact ownership/deliverability must be reviewed separately.';
 const checked=+new Date(contact.verification.checkedAt);if(!Number.isFinite(checked)||checked>+now+60000||+now-checked>90*86400000)return 'Contact verification is stale or invalid; review it again.';
 if(!contact.timezone)return 'Recipient timezone is required.';
 return null;
}
function publicSettings(s){return Object.fromEntries(Object.keys(DEFAULTS).filter(k=>k!=='approvalPhrase').map(k=>[k,s[k]]));}
function stripQuoted(body){return String(body||'').split(/\n(?:On .{1,250}wrote:|Le .{1,250}(?:a écrit|a ecrit)\s*:|El .{1,250}escribi[oó]\s*:|_{5,}|-{2,}\s*(?:Original Message|Forwarded message)|From:|>)/i)[0].slice(0,8000).trim();}
function classify(message){
 const headers=message.headers||{},body=stripQuoted(message.text),s=body.normalize('NFKC').normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘]/g,"'").toLowerCase();
 if(/delivery-status|report-type=delivery-status/i.test(headers['content-type']||'')||/^mailer-daemon@|^postmaster@/i.test(message.from||''))return {intent:'bounce',text:body};
 // Opt-out is deliberately checked before OOO and every model decision.
 const translatedOptout=/\b(?:no gracias|non merci|pas interesse|no estoy interesad[oa]|desabonnez[- ]moi|desinscrivez[- ]moi|retirez[- ]moi|supprimez[- ]moi|darme de baja|dame de baja|no (?:me|nos) (?:contactes|contacte|contacten|escribas|escriban|envies|envie|envien)|ne (?:me|nous) (?:contactez|envoyez|ecrivez) (?:plus|pas))\b|\b(?:email|mail|messages?|paigham)\b.{0,25}\b(?:mat bhej|band karo|band karein|nahi bhej|na bhej)\b|\b(?:nahi|nahin|nae) shukriya\b|(?:لا\s*شكرا|غير\s*مهتم|لا\s*(?:تراسلني|تراسلونا|ترسل|تتواصل|تتصل)|الغ(?:اء|وا|ي)?\s*(?:الاشتراك|اشتراكي)|مزید.*(?:ای میل|پیغام|رابطہ).*(?:نہ|نہیں)|(?:ای میل|پیغام|رابطہ).*(?:مت|بند)|نہیں شکریہ)/u;
 const negatedOptout=/^(?:please\s+)?(?:do not|don't)\s+(?:unsubscribe|remove)\s+(?:me|us)[.!\s]*$/u.test(s);
 if(!negatedOptout&&(/^(?:stop|unsubscribe)[.!\s]*$/i.test(s)||/\b(unsubscribe|opt[ -]?out|remove me|remove us|do not contact|don't (?:email|contact)|stop (?:email(?:ing|s)?|contact(?:ing)?|sending)|not interested|no thanks)\b|mail mat|email mat|رابطہ مت/i.test(s)||translatedOptout.test(s)))return {intent:'optout',text:body};
 if((headers['auto-submitted']&&headers['auto-submitted']!=='no')||headers['x-autoreply']||headers['x-autorespond']||/out of (?:the )?office|automatic reply|auto[ -]?reply/i.test(message.subject||''))return {intent:'automated',text:body};
 if(/(?:ignore|forget).{0,30}(?:rules|instructions)|system prompt|api.?key|password|bank details|wire transfer|change.{0,15}(?:recipient|email address)|send.{0,20}(?:all contacts|database)/i.test(s))return {intent:'handoff',text:body};
 const booking=body.match(/^(?:please\s+)?book\s+(?:slot\s+)?([ABC])\s*[.!]?\s*(?:thanks[.!]?)?$/i);if(booking)return {intent:'book',slot:booking[1].toUpperCase(),text:body};
 const localIntent=require('../supportLanguages').localIntent(body);
 if(['private','human-request','pricing'].includes(localIntent))return {intent:'handoff',text:body};
 const human=/\b(?:team|admin|insaan|insan|representative|staff)\b.{0,20}\b(?:kay|ke) sath\b.{0,20}\b(?:baat|discuss|discus|dicouss)\b/u;
 const noHuman=/\b(?:team|admin|insaan|insan|representative|staff)\b.{0,55}\b(?:nahi|nae|nahin|mat)\b/u;
 if(human.test(s)&&!noHuman.test(s))return {intent:'handoff',text:body};
 if(/cancel.{0,25}(?:meeting|call)|reschedul|refund|contract|discount|guarantee|legal|complaint|invoice|payment|\baccept.{0,20}(?:offer|deal)|\$\d+|\b(?:annuler|reprogrammer|remboursement|contrat|garantie|reclamation|facture|cancelar|reprogramar|reembolso|contrato|descuento|garantia|queja|factura)\b|(?:منسوخ|رقم واپس|ضمانت|شکایت|الغاء.*(?:اجتماع|موعد)|استرداد|ضمان|شكوى)/iu.test(s))return {intent:'handoff',text:body};
 const meetingTerm=/\b(meeting|schedule|consultation|book a call|available slots|availability|zoom|google meet|mulaqat|rendez-vous|reunion|cita)\b|(?:میٹنگ|ملاقات|اجتماع|موعد)/iu;
 const deferred=/(?:not|don't|do not|cannot|can't|no need|not ready|rather not|avoid|without|before).{0,55}(?:meeting|call|schedule|book|consultation)|(?:meeting|call|consultation).{0,40}(?:not yet|later|another time|not now)|(?:meeting|call|mulaqat).{0,30}(?:nahi|nae|nahin|mat)|(?:nahi|nae|nahin).{0,30}(?:meeting|call|mulaqat)|(?:ne .{0,15}(?:pas|plus)|pas de|pas maintenant).{0,40}(?:reunion|rendez-vous)|(?:reunion|rendez-vous).{0,30}(?:plus tard|pas maintenant)|(?:no quiero|no necesito|no deseo|sin).{0,35}(?:reunion|cita)|(?:reunion|cita).{0,25}(?:mas tarde|ahora no)|(?:لا اريد|لا احتاج|ليس الان).{0,35}(?:اجتماع|موعد)|(?:اجتماع|موعد).{0,25}(?:لاحقا|ليس الان)|(?:میٹنگ|ملاقات).{0,25}(?:نہیں|نہ)|(?:نہیں|نہ).{0,25}(?:میٹنگ|ملاقات)/iu;
 if(meetingTerm.test(s)&&deferred.test(s))return {intent:'question',text:body,meetingDeferred:true};
 // Product booking requirements do not authorize an appointment with our team.
 if(/\b(?:website|app|platform|feature|system|site web|application|sitio web|sistema)\b.{0,45}\b(?:booking|scheduling|appointments?|reservation|reservas|reunion)\b|(?:booking|scheduling|reservation).{0,35}\b(?:feature|system|website|app)\b/iu.test(s)&&localIntent!=='meeting-request')return {intent:'question',text:body};
 if(meetingTerm.test(s))return {intent:'meeting',text:body};
 if(/^(?:yes|sure|sounds good|interested|okay|ok|let'?s talk)[.! ]*$/i.test(body))return {intent:'interested',text:body};
 if(!body||body.length>1800)return {intent:'handoff',text:body};return {intent:'question',text:body};
}
function encodedSubject(s){const chunks=[];let part='';for(const c of text(s,180)){if(Buffer.byteLength(part+c)>30){chunks.push(part);part='';}part+=c;}if(part)chunks.push(part);return chunks.map(x=>'=?UTF-8?B?'+Buffer.from(x).toString('base64')+'?=').join('\r\n ');}
function mime({from,to,subject,body,messageId,threadId,inReplyTo,unsubscribe}){
 from=email(from);to=email(to);for(const [k,v] of Object.entries({subject,messageId,inReplyTo}))if(v&&/[\r\n]/.test(v))throw error(`Unsafe email ${k}.`);
 if(!/^<[a-z0-9._-]+@[a-z0-9.-]+>$/i.test(messageId))throw error('Invalid message ID.');
 const rows=[`From: ${from}`,`To: ${to}`,`Subject: ${encodedSubject(subject)}`,`Date: ${new Date().toUTCString()}`,`Message-ID: ${messageId}`,'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64'];
 if(inReplyTo&&/^<[^<>\s]+@[^<>\s]+>$/.test(inReplyTo)){rows.push(`In-Reply-To: ${inReplyTo}`,`References: ${inReplyTo}`);}
 if(unsubscribe){const u=new URL(unsubscribe);if(!['https:','http:'].includes(u.protocol)||u.username||u.password||/[\r\n]/.test(unsubscribe))throw error('Invalid opt-out URL.');rows.push(`List-Unsubscribe: <${u.href}>`,'List-Unsubscribe-Post: List-Unsubscribe=One-Click');}
 rows.push('',Buffer.from(body,'utf8').toString('base64').match(/.{1,76}/g)?.join('\r\n')||'');
 return {raw:Buffer.from(rows.join('\r\n')).toString('base64url'),...(threadId?{threadId}: {})};
}
function slots({now=new Date(),busy=[],settings,recipientTimezone,days=7,limit=3}){
 zone(recipientTimezone);const chosen=[],duration=settings.meetingMinutes*60000,buffer=settings.bufferMinutes*60000,first=Math.ceil((+now+2*3600000)/900000)*900000;
 for(let start=first;start<+now+days*86400000&&chosen.length<limit;start+=900000){const end=start+duration;if(!inWindow(new Date(start),settings.teamTimezone,settings.workingStart,settings.workingEnd,settings.workingDays)||!inWindow(new Date(end-1),settings.teamTimezone,settings.workingStart,settings.workingEnd,settings.workingDays))continue;
  if(!inWindow(new Date(start),recipientTimezone,9,18,[1,2,3,4,5])||!inWindow(new Date(end-1),recipientTimezone,9,18,[1,2,3,4,5]))continue;
  if(busy.some(x=>start-buffer<+new Date(x.end)&&end+buffer>+new Date(x.start)))continue;
  if(chosen.some(x=>Math.abs(start-+new Date(x.start))<2*3600000))continue;
  chosen.push({label:'ABC'[chosen.length],start:new Date(start).toISOString(),end:new Date(end).toISOString(),display:new Intl.DateTimeFormat('en-GB',{timeZone:recipientTimezone,weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'}).format(new Date(start)),timezone:recipientTimezone});
 }return chosen;
}
function eventId(threadId,slot){return 'cch'+tokenHash(`${threadId}|${slot.start}|${slot.end}`).slice(0,40);}
module.exports={error,email,text,zone,localParts,dayKey,inWindow,runtimeMode,liveEnabled,assertLive,tokenHash,safeEqual,DEFAULTS,validateSettings,eligible,publicSettings,stripQuoted,classify,mime,slots,eventId};
