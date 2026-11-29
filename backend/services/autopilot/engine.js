'use strict';
const crypto=require('node:crypto');
const p=require('./policy');
const conversationCopy=require('./conversationCopy');
const vault=require('./crypto');
const {GoogleProvider}=require('./google');
/** Persistent single-account worker. No recipient, URL, command or event arguments come from model output. */
function createEngine(options={}){
 const db=options.models||require('../../models/SalesAutomation');
 const Company=options.Company||require('../../models/SalesCompany');
 const env=options.env||process.env,now=options.now||(()=>new Date());
 const provider=options.provider||new GoogleProvider({models:db,env});
 const answer=options.answer||require('../websiteAssistant').answerWebsiteQuestion;
 const draft=options.draft||((company,service)=>require('../salesResearch').buildDraft(company,service));
 const services=options.services||(()=>require('../salesWorkspace').services());
 const discover=options.discover||((campaign)=>require('../salesWorkspace').enqueueDiscovery({city:campaign.city,industry:campaign.industry,limit:campaign.discoveryLimit,confirm:true},campaign.createdBy));
 const research=options.research||((company,admin)=>require('../salesWorkspace').enqueueResearch(company._id,admin));
 let running=false;
 async function event(kind,detail,thread,data){await db.Event.create({kind,detail:p.text(detail,800),...(thread?{thread}:{}),...(data?{data}:{})});}
 async function settings(){return db.Settings.findOneAndUpdate({key:'global'},{$setOnInsert:p.DEFAULTS},{upsert:true,returnDocument:'after',setDefaultsOnInsert:true});}
 async function acquire(key='worker'){const owner=crypto.randomBytes(16).toString('hex');try{const lock=await db.Lock.findOneAndUpdate({key,$or:[{until:{$lt:now()}},{until:null}]},{$set:{owner,until:new Date(+now()+120000)}},{upsert:true,returnDocument:'after'});return lock?.owner===owner?owner:null;}catch(e){if(e.code===11000)return null;throw e;}}
 async function release(owner){await db.Lock.deleteOne({key:'worker',owner});}
 async function owned(owner){return !!await db.Lock.findOne({key:'worker',owner,until:{$gt:now()}}).lean();}
 async function liveGuard(thread,owner,{isReply=false}={}){
  p.assertLive(env);if(owner&&!await owned(owner))throw p.error('Worker lease was lost; no external action allowed.',409);
  const s=await settings();if(s.paused||!s.policyConfirmed)throw p.error('Automation is paused or unapproved.',409);
  const [current,contact,company,campaign]=await Promise.all([db.Thread.findById(thread._id).lean(),db.Contact.findById(thread.contact).lean(),Company.findById(thread.company).lean(),db.Campaign.findById(thread.campaign).lean()]);
  if(!current||current.mode!==(isReply?'human':'auto'))throw p.error('Conversation is not authorised for this action.',409);
  if(!campaign||campaign.status!=='active'||campaign.policyRevision!==s.revision)throw p.error('Campaign is paused or needs policy reapproval.',409);
  if(p.eligible(contact,company,now()))throw p.error(p.eligible(contact,company,now()),409);
  if(campaign.mission){
   const Mission=options.Mission||require('../../models/SalesMission').Mission;
   const mission=await Mission.findById(campaign.mission).lean();
   if(!mission||mission.status!=='running')throw p.error('The research mission is paused or completed.',409);
  }
  return {s,current,contact,company,campaign};
 }
 async function suppress(thread,reason){
  await db.Contact.updateOne({_id:thread.contact},{$set:{suppressedAt:now(),suppressionReason:reason}});
  await Company.updateOne({_id:thread.company},{$set:{status:'do-not-contact'}});
  await db.Thread.updateOne({_id:thread._id},{$set:{mode:'stopped',stage:reason,needsAttention:reason,nextFollowupAt:null},$inc:{revision:1}});
  await db.Message.updateMany({thread:thread._id,direction:'out',state:'queued'},{$set:{state:'cancelled',error:reason}});
  await event('suppressed',reason,thread._id);
 }
 async function handoff(thread,reason){await db.Thread.updateOne({_id:thread._id,mode:{$ne:'stopped'}},{$set:{mode:'human',needsAttention:reason,nextFollowupAt:null},$inc:{revision:1}});await db.Message.updateMany({thread:thread._id,state:'queued'},{$set:{state:'cancelled',error:'Human takeover',cancelledAt:now()}});await event('human-review',reason,thread._id);}
 async function emailLanguage(thread,fallbackText=''){
  const rows=await db.Message.find({thread:thread._id,direction:'in',state:{$in:['received','handled']}}).sort({createdAt:-1}).limit(201).lean();
  if(rows.length>200)return null;
  const meaningful=rows.filter(m=>!['automated','bounce','optout'].includes(m.purpose));
  const latest=meaningful.find(m=>m.providerId===thread.lastInboundId)||meaningful[0];
  const history=meaningful.filter(m=>m!==latest).reverse().map(m=>({role:'visitor',text:p.stripQuoted(m.text)}));
  return conversationCopy.language(p.stripQuoted(latest?.text||''),history,fallbackText||thread.firstMessage?.body||'');
 }
 async function queue(thread,{key,purpose,subject,body,sources=[],generation='approved-template',reply}){
  const record={thread:thread._id,key,direction:'out',purpose,subject:p.text(subject||thread.subject,180),text:p.text(body,10000),sourceIds:sources.map(x=>typeof x==='string'?x:x.id),generation,state:'queued',mode:p.runtimeMode(env),expectedInboundId:reply?.id||null,replyToId:reply?.messageId||null,replyToProviderId:reply?.id||null};
  try{return await db.Message.create(record);}catch(e){
   if(e.code!==11000)throw e;
   // Only an explicit owner handback can reopen an unsent cancelled generation.
   // Sent/uncertain messages retain their unique key and can never be regenerated.
   const reopened=await db.Message.findOneAndUpdate({key,state:'blocked',error:'Regenerate after owner handback'},{$set:record},{returnDocument:'after'});
   return reopened||db.Message.findOne({key});
  }
 }
 async function resume(thread){
  let current=await db.Thread.findById(thread._id).lean();
  if(!current||current.mode==='stopped')throw p.error('Stopped conversations cannot resume.',409);
  // Observe mailbox-side human replies/opt-outs before restoring cancelled work.
  if(current.gmailThreadId&&p.runtimeMode(env)==='live'){await syncThread(current);current=await db.Thread.findById(current._id).lean();}
  if(!current||current.mode==='stopped')throw p.error('Stopped conversations cannot resume.',409);
  const [contact,company]=await Promise.all([db.Contact.findById(current.contact).lean(),Company.findById(current.company).lean()]);
  const reason=p.eligible(contact,company,now());if(reason)throw p.error(reason,409);
  if(await db.Message.findOne({thread:current._id,state:{$in:['uncertain','sending']}}).lean()||['creating','uncertain'].includes(current.booking?.status))throw p.error('Reconcile uncertain external actions before handing back.',409);
  if(await db.Message.findOne({thread:current._id,purpose:'human-reply',state:'queued'}).lean())throw p.error('A human reply is waiting to send. Finish it before handing back.',409);
  const latestId=current.lastInboundId||null;
  const answered=latestId?await db.Message.findOne({thread:current._id,direction:'out',state:'sent',$or:[{expectedInboundId:latestId},{purpose:'external-human',sentAt:{$gte:new Date(current.lastInboundAt)}}]}).lean():null;
  const cancelled=answered?[]:await db.Message.find({thread:current._id,direction:'out',state:'cancelled',error:'Human takeover',purpose:{$in:['intro','followup','answer','slots','booking-confirmation']}}).sort({createdAt:-1}).limit(50).lean();
  const updated=await db.Thread.updateOne({_id:current._id,mode:{$ne:'stopped'},revision:current.revision},{$set:{mode:'auto',needsAttention:''},$inc:{revision:1}});
  if(!updated.matchedCount)throw p.error('Conversation changed. Refresh before handing back.',409);
  let restored=0;
  for(const m of cancelled){
   if((m.expectedInboundId||null)!==latestId)continue;
   if(!latestId&&m.purpose==='intro'&&await db.Message.findOne({thread:current._id,direction:'out',state:'sent'}).lean())continue;
   if(!latestId&&m.purpose==='followup'&&await db.Message.findOne({thread:current._id,direction:'out',state:'sent',purpose:{$in:['human-reply','external-human']},sentAt:{$gte:new Date(m.cancelledAt||m.createdAt)}}).lean())continue;
   // Expired meeting choices must be generated again, never resent as available.
   const regenerate=m.purpose==='slots';
   const result=await db.Message.updateOne({_id:m._id,state:'cancelled',error:'Human takeover'},{$set:{state:regenerate?'blocked':'queued',error:regenerate?'Regenerate after owner handback':''},$unset:{cancelledAt:1}});
   if(!result.modifiedCount)continue;
   restored++;
   if(regenerate&&latestId)await db.Message.updateOne({thread:current._id,direction:'in',providerId:latestId,state:'handled'},{$set:{state:'received'},$unset:{handledAt:1}});
  }
  await event('automation-resumed',`Owner returned this conversation to AI; ${restored} unsent response(s) restored.`,current._id);
  return {mode:'auto',restoredMessages:restored};
 }
 async function syncThread(thread){
  if(!thread.gmailThreadId)return;
  const account=await provider.load();const mail=await provider.thread(thread.gmailThreadId);
  for(const m of mail.sort((a,b)=>a.internalDate-b.internalDate)){
   const key=`gmail:${m.id}`;if(await db.Message.findOne({$or:[{key},{providerId:m.id,direction:'out'}]}).lean())continue;
   const contact=await db.Contact.findById(thread.contact).lean();
   if(m.from===account.email){
    const pending=await db.Message.findOne({thread:thread._id,rfcMessageId:m.messageId,direction:'out'}).lean();
    if(pending){await db.Message.updateOne({_id:pending._id},{$set:{state:'sent',providerId:m.id,sentAt:new Date(m.internalDate||+now()),error:''}});continue;}
    try { await db.Message.create({thread:thread._id,key,direction:'out',purpose:'external-human',subject:p.text(m.subject,180),text:p.text(m.text,16000),providerId:m.id,rfcMessageId:m.messageId,state:'sent',mode:'live',generation:'human-mailbox',sentAt:new Date(m.internalDate||+now())}); }
    catch(e){if(e.code===11000)continue;throw e;}
    await handoff(thread,'A human sent a message from the mailbox; automatic replies are paused for this conversation.');continue;
   }
   const classification=p.classify(m);
   if(m.from!==contact?.email&&classification.intent!=='bounce'){
    await handoff(thread,'Another participant replied. Verify identity manually; the agent will not switch recipients.');continue;
   }
   let saved;try{saved=await db.Message.create({thread:thread._id,key,direction:'in',purpose:classification.intent,subject:p.text(m.subject,180),text:m.text,providerId:m.id,rfcMessageId:m.messageId,state:'received',mode:'live'});}catch(e){if(e.code===11000)continue;throw e;}
   if(['optout','bounce'].includes(classification.intent)){await suppress(thread,classification.intent);await db.Message.updateOne({_id:saved._id},{$set:{state:'handled',handledAt:now()}});break;}
   if(classification.intent==='automated'){await db.Message.updateOne({_id:saved._id},{$set:{state:'handled',handledAt:now()}});await db.Thread.updateOne({_id:thread._id},{$set:{nextFollowupAt:new Date(+now()+7*86400000)}});continue;}
   await db.Thread.updateOne({_id:thread._id},{$set:{lastInboundId:m.id,lastInboundMessageId:m.messageId,lastInboundAt:new Date(m.internalDate||+now()),nextFollowupAt:null,stage:'replied'},$inc:{revision:1}});
   await db.Message.updateMany({thread:thread._id,state:'queued'},{$set:{state:'cancelled',error:'New inbound message superseded pending response.'}});
   if(m.tooLarge)await handoff(thread,'The incoming message exceeded the safe processing bound.');
  }
  await db.Thread.updateOne({_id:thread._id},{$set:{lastSyncAt:now()}});
 }
 async function offerSlots(thread,s,contact,reply){
  if(thread.booking?.status==='confirmed'){await handoff(thread,'A meeting is already booked; changes require human review.');return;}
  if(!s.autoBook){await handoff(thread,'Client requested a meeting; automatic calendar booking is disabled.');return;}
  const language=await emailLanguage(thread);if(!language){await handoff(thread,'Meeting instructions need a team member in the customer language.');return;}
  const busy=await provider.busy(s.calendarId,now().toISOString(),new Date(+now()+7*86400000).toISOString());
  const choices=p.slots({now:now(),busy,settings:s,recipientTimezone:contact.timezone});
  if(!choices.length){await handoff(thread,'No meeting availability was found in the next seven days.');return;}
  const offerKey='reply:'+reply.id;
  await db.Thread.updateOne({_id:thread._id,mode:'auto'},{$set:{slots:choices,slotOfferKey:offerKey,slotExpiresAt:new Date(+now()+24*3600000),stage:'slots-pending'}});
  const body=conversationCopy.slotOffer(language,{minutes:s.meetingMinutes,zone:contact.timezone,choices});
  await queue(thread,{key:`reply:${reply.id}`,purpose:'slots',body,reply});
 }
 function verifiedEvent(record,slot,contact,thread){return record&&record.status!=='cancelled'&&record.extendedProperties?.private?.cchThread===String(thread._id)&&+new Date(record.start?.dateTime)===+new Date(slot.start)&&+new Date(record.end?.dateTime)===+new Date(slot.end)&&(record.attendees||[]).some(a=>a.email?.toLowerCase()===contact.email);}
 async function book(thread,s,contact,reply,label,owner){
  if(!s.autoBook){await handoff(thread,'Meeting request needs human approval because auto-book is disabled.');return;}
  const language=await emailLanguage(thread);if(!language){await handoff(thread,'Booking confirmation needs a team member in the customer language.');return;}
  const slot=(thread.slots||[]).find(x=>x.label===label);if(!slot||!thread.slotExpiresAt||+new Date(thread.slotExpiresAt)<+now()||+new Date(slot.start)<=+now()){await offerSlots(thread,s,contact,reply);return;}
  const id=p.eventId(thread._id,slot);
  if(thread.booking?.status==='confirmed'&&thread.booking.eventId!==id){await handoff(thread,'A meeting already exists. Request a human to change it.');return;}
  // A BOOK reply can only confirm options that were actually communicated.
  // Older records lack slotOfferKey. Verify the formatted choice in the sent email too.
  const sentOffer=await db.Message.findOne({thread:thread._id,direction:'out',purpose:'slots',state:'sent',...(thread.slotOfferKey?{key:thread.slotOfferKey}:{})}).sort({sentAt:-1}).lean();
  if(!sentOffer?.text.includes(slot.label+': '+slot.display)){await offerSlots(thread,s,contact,reply);return;}
  await syncThread(thread);
  const current=await liveGuard(thread,owner);
  if(current.current.lastInboundId!==reply.id)return;
  const prior=await provider.getEvent(s.calendarId,id);
  let record=prior;
  if(prior&&!verifiedEvent(prior,slot,contact,thread)){await handoff(thread,'Existing calendar event does not match the confirmed meeting.');return;}
  if(!record){
   const fresh=await liveGuard(thread,owner);if(fresh.current.lastInboundId!==reply.id||fresh.current.mode!=='auto')return;
   const busy=await provider.busy(s.calendarId,new Date(+new Date(slot.start)-s.bufferMinutes*60000).toISOString(),new Date(+new Date(slot.end)+s.bufferMinutes*60000).toISOString());
   if(busy.some(b=>+new Date(slot.start)-s.bufferMinutes*60000<+new Date(b.end)&&+new Date(slot.end)+s.bufferMinutes*60000>+new Date(b.start))){await offerSlots(thread,s,contact,reply);return;}
   const bookingKey='booking:'+p.dayKey(now(),s.teamTimezone),used=await db.Usage.findOne({key:bookingKey}).lean();
   if((used?.count||0)>=(s.maxMeetingsPerDay||3)){await handoff(thread,'Daily automatic meeting cap reached.');return;}
   await db.Usage.findOneAndUpdate({key:bookingKey},{$inc:{count:1},$set:{lastAt:now()}},{upsert:true,returnDocument:'after'});
   await db.Thread.updateOne({_id:thread._id},{$set:{booking:{status:'creating',eventId:id,slot,calendarId:s.calendarId}}});
   try{const final=await liveGuard(thread,owner);if(final.current.lastInboundId!==reply.id)throw p.error('A newer reply requires review.',409);record=await provider.book({calendarId:s.calendarId,id,slot,recipient:contact.email,settings:s,thread:thread._id});}
   catch(e){await db.Thread.updateOne({_id:thread._id},{$set:{booking:{status:'uncertain',eventId:id,slot,calendarId:s.calendarId}}});await handoff(thread,'Calendar request outcome is uncertain. Check the event before attempting another booking.');return;}
  }
  if(!verifiedEvent(record,slot,contact,thread)){await handoff(thread,'Calendar did not confirm the requested event details.');return;}
  const meet=record.hangoutLink||(record.conferenceData?.entryPoints||[]).find(x=>x.entryPointType==='video')?.uri;
  // Only allow links from the fixed trusted Calendar provider, not email text/model output.
  const safeLink=u=>{try{const v=new URL(u);return v.protocol==='https:'&&['meet.google.com','calendar.google.com','www.google.com'].includes(v.hostname)?v.href:'';}catch{return '';}};
  const link=safeLink(meet)||safeLink(record.htmlLink);
  await db.Thread.updateOne({_id:thread._id},{$set:{stage:'booked',booking:{status:'confirmed',eventId:id,start:slot.start,end:slot.end,link,calendarId:s.calendarId,confirmedAt:thread.booking?.status==='confirmed'?thread.booking.confirmedAt:now()},nextFollowupAt:null}});
  await queue(thread,{key:`reply:${reply.id}`,purpose:'booking-confirmation',body:conversationCopy.bookingConfirmation(language,{display:slot.display,zone:contact.timezone,link}),reply});
  await event('meeting-booked','Calendar confirmed the recipient-selected slot.',thread._id,{eventId:id,start:slot.start});
 }
 async function reconcileBooking(thread){
  const booking=thread.booking;if(!booking?.eventId||!booking.slot||!['creating','uncertain'].includes(booking.status))return {changed:false,note:'No unresolved calendar creation recorded.'};
  const contact=await db.Contact.findById(thread.contact).lean(),s=await settings();
  const calendarId=booking.calendarId||s.calendarId,record=await provider.getEvent(calendarId,booking.eventId);
  if(!record)return {changed:false,note:'Event was not found. No new event was created and no email was sent. Keep human review until the provider outcome is resolved.'};
  if(!verifiedEvent(record,booking.slot,contact,thread))throw p.error('Existing event does not match recipient, time or conversation. Keep human review.',409);
  await db.Thread.updateOne({_id:thread._id,'booking.eventId':booking.eventId},{$set:{stage:'booked',booking:{status:'confirmed',eventId:booking.eventId,start:booking.slot.start,end:booking.slot.end,calendarId,confirmedAt:now()},needsAttention:'Calendar event reconciled. A human should confirm the details with the client.',nextFollowupAt:null}});
  await event('meeting-reconciled','Existing Google event verified without creating an event or sending a message.',thread._id,{eventId:booking.eventId});
  return {changed:true,eventId:booking.eventId,note:'Existing event verified. Conversation stays under human review; no extra email or invitation was sent.'};
 }
 async function handle(thread,s,owner){
  const campaign=await db.Campaign.findById(thread.campaign).lean();
  if(!campaign||campaign.status!=='active'||campaign.policyRevision!==s.revision)return;
  const incoming=await db.Message.findOne({thread:thread._id,direction:'in',state:'received'}).sort({createdAt:-1}).lean();if(!incoming)return;
  if(thread.mode!=='auto'||!s.autoReplies)return;
  if(incoming.providerId!==thread.lastInboundId){await db.Message.updateOne({_id:incoming._id},{$set:{state:'handled',error:'Superseded by newer inbound message.'}});return;}
  const contact=await db.Contact.findById(thread.contact).lean(),reply={id:incoming.providerId,messageId:incoming.rfcMessageId};
  const intent=p.classify({text:incoming.text,subject:incoming.subject,from:contact?.email});
  if(intent.intent==='handoff'){await handoff(thread,'A client question requires a human decision or clarification.');}
  else if(intent.intent==='book')await book(thread,s,contact,reply,intent.slot,owner);
  else if(['meeting','interested'].includes(intent.intent))await offerSlots(thread,s,contact,reply);
  else if(intent.intent==='optout')await suppress(thread,'optout');
  else {
   // Preserve the entire bounded conversation; do not silently drop early context.
   const history=await db.Message.find({thread:thread._id,state:{$in:['sent','received','handled']}}).sort({createdAt:1}).limit(201).lean();
   if(history.length>200){await handoff(thread,'Conversation exceeds the automatic history bound.');return;}
   const response=await answer(intent.text,history.filter(m=>m._id.toString()!==incoming._id.toString()).map(m=>({role:m.direction==='in'?'visitor':'ai',text:m.text})));
   if(response.action||['human-request','meeting-request','pricing','timeline','guarantee'].includes(response.intent)){await handoff(thread,'The client request or commercial commitment needs a team member. No automatic response was sent.');return;}
   if(!response.sources?.length||['unknown','private','private-status','off-topic'].includes(response.intent)){await handoff(thread,'The answer is not supported by approved website knowledge.');return;}
   if(typeof response.text!=='string'||!response.text.trim()){await handoff(thread,'The approved response is empty; a team member must review it.');return;}
   await queue(thread,{key:`reply:${reply.id}`,purpose:'answer',body:response.text,sources:response.sources,generation:response.mode,reply});
  }
  await db.Message.updateOne({_id:incoming._id},{$set:{state:'handled',handledAt:now()}});
 }
 async function prepare(thread,s){
  const [contact,company,campaign]=await Promise.all([db.Contact.findById(thread.contact).lean(),Company.findById(thread.company).lean(),db.Campaign.findById(thread.campaign).lean()]);
  const reason=p.eligible(contact,company,now());if(reason){await handoff(thread,reason);return;}
  if(!campaign||campaign.status!=='active'||campaign.policyRevision!==s.revision||thread.mode!=='auto')return;
  if(thread.stage==='enrolled'){
   if(!company.research){if(company.status==='research-failed'){await handoff(thread,'Website research failed. Review the recorded error before retrying; automatic outreach is blocked.');return;}if(env.CCH_RESEARCH_ENABLED!=='false'&&!company.researchJob)await research(company,campaign.createdBy);return;}
   const service=(await services()).find(x=>x.slug===campaign.serviceSlug);if(!service){await handoff(thread,'The campaign service is no longer published.');return;}
   const intro=thread.firstMessage||draft(company,service);if(!intro.subject||!intro.body)throw p.error('First-message snapshot is incomplete.',409);await db.Thread.updateOne({_id:thread._id},{$set:{subject:intro.subject}});
   await queue({_id:thread._id,subject:intro.subject},{key:`intro:${thread._id}`,purpose:'intro',body:intro.body,sources:intro.evidenceIds,generation:intro.generationMode});
  }else if(thread.nextFollowupAt&&+new Date(thread.nextFollowupAt)<=+now()&&!thread.lastInboundAt&&thread.followups<s.maxFollowups){
   const intro=await db.Message.findOne({thread:thread._id,purpose:'intro',direction:'out',state:'sent'}).lean();
   const language=await emailLanguage(thread,intro?.text||'');
   const body=language&&conversationCopy.followup(language);if(!body){await handoff(thread,'Follow-up needs a team member in the customer language.');return;}
   await queue(thread,{key:`followup:${thread._id}:${thread.followups+1}`,purpose:'followup',body});
  }
 }
 async function dispatch(message,owner){
  let thread=await db.Thread.findById(message.thread).select('+unsubCipher').lean();if(!thread)return;
  let safe;try{safe=await liveGuard(thread,owner,{isReply:message.purpose==='human-reply'});}catch(e){await db.Message.updateOne({_id:message._id,state:'queued'},{$set:{error:e.message}});return;}
  if(thread.mode==='human'&&message.purpose!=='human-reply')return;
  const {s,contact}=safe;
  if(!p.inWindow(now(),contact.timezone,9,18,[1,2,3,4,5]))return;
  if(message.purpose==='slots'&&(!thread.slotExpiresAt||+new Date(thread.slotExpiresAt)<=+now()||(thread.slots||[]).some(slot=>+new Date(slot.start)<=+now()))){
   await handoff(thread,'The queued meeting choices expired before sending. A team member can offer fresh times.');
   return;
  }
  if(thread.gmailThreadId){await syncThread(thread);thread=await db.Thread.findById(thread._id).select('+unsubCipher').lean();}
  if((message.expectedInboundId||null)!==(thread.lastInboundId||null)){await db.Message.updateOne({_id:message._id},{$set:{state:'cancelled',error:'Incoming reply changed before dispatch.'}});return;}
  await liveGuard(thread,owner,{isReply:message.purpose==='human-reply'});
  if(message.purpose==='followup'&&(thread.lastInboundAt||thread.followups>=s.maxFollowups)){
   await db.Message.updateOne({_id:message._id,state:'queued'},{$set:{state:'cancelled',error:'Follow-up is no longer permitted by the conversation or current policy.'}});return;
  }
  const key='send:'+p.dayKey(now(),s.teamTimezone),previousKey='send:'+p.dayKey(new Date(+now()-86400000),s.teamTimezone);
  const [usage,lastAttempt]=await Promise.all([db.Usage.findOne({key}).lean(),db.Usage.findOne({key:{$in:[key,previousKey]}}).sort({lastAt:-1}).lean()]);
  // A new calendar day resets the daily allowance, not the spacing between emails.
  if((usage?.count||0)>=s.dailyLimit||(lastAttempt&&+now()-+new Date(lastAttempt.lastAt)<s.minGapMinutes*60000))return;
  let token;if(!thread.unsubCipher){token=crypto.randomBytes(32).toString('hex');await db.Thread.updateOne({_id:thread._id},{$set:{unsubHash:p.tokenHash(token),unsubCipher:vault.seal(token,env)}});}else token=vault.open(thread.unsubCipher,env);
  const publicBase=new URL(env.CCH_PUBLIC_API_URL||'');if(publicBase.protocol!=='https:'||publicBase.username||publicBase.password||publicBase.search||publicBase.hash||publicBase.pathname!=='/')throw p.error('Live sending needs a public HTTPS API origin for opt-outs.',409);
  const unsubscribe=new URL('/api/sales-agent/unsubscribe',publicBase);unsubscribe.searchParams.set('t',token);
  const language=await emailLanguage(thread,message.text);
  const body=`${message.text}\n\n${conversationCopy.footer(language,{sender:s.senderName,postalAddress:s.postalAddress,website:s.websiteUrl,unsubscribe:unsubscribe.href})}`;
  const rfcMessageId=`<cch.${p.tokenHash(message.key).slice(0,40)}@${new URL(s.websiteUrl).hostname}>`;
  const claimed=await db.Message.findOneAndUpdate({_id:message._id,state:'queued'},{$set:{state:'sending',rfcMessageId,error:''}},{returnDocument:'after'});if(!claimed)return;
  // Count attempted transmissions too; an unknown network outcome must not free capacity for retries.
  await db.Usage.findOneAndUpdate({key},{$inc:{count:1},$set:{lastAt:now()}},{upsert:true,returnDocument:'after'});
  try{
   const final=await liveGuard(thread,owner,{isReply:message.purpose==='human-reply'});
   if((message.expectedInboundId||null)!==(final.current.lastInboundId||null)){
    await db.Message.updateOne({_id:message._id,state:'sending'},{$set:{state:'cancelled',error:'A newer reply arrived before sending.'}});
    return;
   }
   const result=await provider.send({to:contact.email,subject:message.subject,body,messageId:rfcMessageId,threadId:thread.gmailThreadId,inReplyTo:message.replyToId,unsubscribe:unsubscribe.href});
   if(!result.id||!result.threadId)throw new Error('Missing send receipt.');
   await db.Message.updateOne({_id:message._id,state:'sending'},{$set:{state:'sent',providerId:result.id,sentAt:now(),error:''}});
   const changes={gmailThreadId:result.threadId,lastOutboundAt:now()};if(message.purpose==='slots')changes.stage='slots-offered';if(message.purpose==='intro'){changes.stage='contacted';changes.nextFollowupAt=new Date(+now()+s.followupDays*86400000);}if(message.purpose==='followup')changes.nextFollowupAt=thread.followups+1<s.maxFollowups?new Date(+now()+s.followupDays*86400000):null;
   await db.Thread.updateOne({_id:thread._id},{$set:changes,...(message.purpose==='followup'?{$inc:{followups:1}}:{})});
   await event('mail-sent','Gmail accepted the message; inbox placement is not guaranteed.',thread._id,{messageId:String(message._id),providerId:result.id});
  }catch(e){await db.Message.updateOne({_id:message._id,state:'sending'},{$set:{state:'uncertain',error:'External send outcome needs reconciliation; no automatic retry.'}});await handoff(thread,'Email send outcome is uncertain. The agent will not resend automatically.');await event('send-uncertain','Inspect the Gmail sent folder and reconcile before taking action.',thread._id);}
 }
 async function reconcile(message){if(!message.rfcMessageId)return;const found=await provider.reconcile(message.rfcMessageId);if(!found)return;await db.Message.updateOne({_id:message._id,state:{$in:['sending','uncertain']}},{$set:{state:'sent',providerId:found.id,sentAt:now(),error:'Reconciled from Gmail; conversation remains under human review.'}});await db.Thread.updateOne({_id:message.thread},{$set:{gmailThreadId:found.threadId,lastOutboundAt:now()}});await event('send-reconciled','Matching message found in Gmail Sent. No duplicate was sent.',message.thread);}
 async function tick(){
  if(running||p.runtimeMode(env)!=='live')return {mode:p.runtimeMode(env),processed:0};running=true;let owner,heartbeat;let count=0;
  try{owner=await acquire();if(!owner)return {skipped:'another-worker'};
   heartbeat=setInterval(()=>db.Lock.updateOne({key:'worker',owner},{$set:{until:new Date(+now()+120000)}}).catch(()=>{}),30000);heartbeat.unref?.();
   const s=await settings(),account=await db.Account.findOne({key:'google'}).lean();if(!account)return {blocked:'Connect Google account'};
   // Read known conversations even while globally paused so unsubscribe/bounce requests take effect.
   const threads=await db.Thread.find({mode:{$ne:'stopped'},gmailThreadId:{$exists:true}}).sort({lastSyncAt:1}).limit(10).lean();
   for(const t of threads){if(!await owned(owner))break;try{await syncThread(t);}catch(e){await event('sync-error','Mailbox sync failed; this conversation will not send until sync succeeds.',t._id);await db.Thread.updateOne({_id:t._id},{$set:{lastSyncAt:now(),needsAttention:'Mailbox sync failed'}});}}
   const uncertain=await db.Message.find({direction:'out',state:{$in:['uncertain','sending']}}).sort({updatedAt:1}).limit(10).lean();for(const m of uncertain)await reconcile(m).catch(()=>{});
   // Non-threaded delivery reports are checked conservatively; false matches cannot trigger outreach.
   if(provider.bounces){const reports=await provider.bounces();for(const b of reports){const addresses=[...new Set(b.failedRecipients||[])];for(const address of addresses){const c=await db.Contact.findOne({email:address}).lean();if(c){const t=await db.Thread.findOne({contact:c._id,mode:{$ne:'stopped'}}).lean();if(t)await suppress(t,'bounce-review');}}}}
   if(s.paused||!s.policyConfirmed||!p.liveEnabled(env))return {paused:true,processed:0};
   const campaigns=await db.Campaign.find({status:'active',policyRevision:s.revision}).sort({lastEvaluatedAt:1,_id:1}).limit(20).lean();
   for(const c of campaigns){
    await db.Campaign.updateOne({_id:c._id},{$set:{lastEvaluatedAt:now()}});
    if(!c.discoveryEnabled||env.CCH_RESEARCH_ENABLED==='false')continue;
    // Consume the recorded job before scheduling another one. A late completion
    // must not be overwritten by the next daily run or lose its prospect records.
    if(c.discoveryJob){
     const Job=options.ResearchJob||require('../../models/SalesResearchJob'),job=await Job.findById(c.discoveryJob).lean();
     if(job?.status==='completed'){
      const companyIds=job.result?.companyIds||[];
      await db.Campaign.updateOne({_id:c._id,discoveryJob:c.discoveryJob},{$addToSet:{prospectIds:{$each:companyIds}},$unset:{discoveryJob:1}});
      c.discoveryJob=null;
      for(const cid of companyIds.slice(0,20)){
       try{const company=await Company.findById(cid).lean();if(company&&company.status==='new'&&!company.researchJob)await research(company,c.createdBy);}
       catch(e){await event('research-error',`A discovered prospect could not be queued: ${p.text(e.message,250)}`);}
      }
     }else if(!job||['failed','cancelled'].includes(job.status)){
      await db.Campaign.updateOne({_id:c._id,discoveryJob:c.discoveryJob},{$unset:{discoveryJob:1},$set:{nextDiscoveryAt:new Date(+now()+15*60000)}});
      c.discoveryJob=null;c.nextDiscoveryAt=new Date(+now()+15*60000);
      await event('discovery-error',job?.error||'The previous discovery job did not complete. A later retry is scheduled.');
     }
    }
    if(!c.discoveryJob&&(!c.nextDiscoveryAt||+new Date(c.nextDiscoveryAt)<=+now())){
     try{
      const job=await discover(c);if(!job?._id)throw p.error('Discovery did not return a durable job.',502);
      await db.Campaign.updateOne({_id:c._id},{$set:{discoveryJob:job._id,nextDiscoveryAt:new Date(+now()+86400000),lastDiscoveryAt:now()}});
      await event('discovery-requested','Research discovery queued. New public contacts are NOT automatically eligible to email.');
     }catch(e){
      await db.Campaign.updateOne({_id:c._id},{$set:{nextDiscoveryAt:new Date(+now()+([409,429].includes(e.status)?60000:15*60000))}});
      await event('discovery-error',e.message);
     }
    }
   }
   const work=await db.Thread.find({mode:'auto',campaign:{$in:campaigns.map(c=>c._id)}}).sort({lastEvaluatedAt:1,_id:1}).limit(20).lean();
   for(const old of work){if(!await owned(owner))break;const t=await db.Thread.findByIdAndUpdate(old._id,{$set:{lastEvaluatedAt:now()}},{returnDocument:'after'}).lean();if(!t)continue;try{await handle(t,s,owner);const latest=await db.Thread.findById(t._id).lean();await prepare(latest,s);count++;}catch(e){await handoff(t,p.text(e.message,300));}}
   const queued=await db.Message.find({direction:'out',state:'queued',mode:'live'}).sort({lastEvaluatedAt:1,createdAt:1,_id:1}).limit(20).lean();
   for(const m of queued){if(!await owned(owner))break;try{await db.Message.updateOne({_id:m._id,state:'queued'},{$set:{lastEvaluatedAt:now()}});await dispatch(m,owner);}catch(e){await db.Message.updateOne({_id:m._id,state:'queued'},{$set:{error:p.text(e.message,300)}});}}
   await db.Settings.updateOne({key:'global'},{$set:{lastError:''}});await event('cycle-completed',`Worker evaluated ${count} enrolled conversations. See message receipts for actual sends.`);return {processed:count};
  }catch(e){await db.Settings.updateOne({key:'global'},{$set:{lastError:p.text(e.message,300)}}).catch(()=>{});return {error:p.text(e.message,300)};}
  finally{if(heartbeat)clearInterval(heartbeat);if(owner)await release(owner).catch(()=>{});running=false;}
 }
 return {settings,event,tick,syncThread,handle,prepare,dispatch,suppress,handoff,queue,resume,reconcile,liveGuard,acquire,release,offerSlots,book,reconcileBooking};
}
let timer,engine;
function getEngine(){return engine||(engine=createEngine());}
function start(){if(timer||p.runtimeMode()!=='live'||process.env.CCH_AUTOPILOT_WORKER!=='in-process')return;timer=setInterval(()=>getEngine().tick(),60000);timer.unref?.();setImmediate(()=>getEngine().tick());}
function stop(){if(timer)clearInterval(timer);timer=null;}
module.exports={createEngine,getEngine,start,stop};
