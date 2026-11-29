const Notification=require('../models/OwnerNotification');
const {sendEmail}=require('./emailService');
const {normalizeNumber}=require('./whatsappService');
const clean=(x,max=900)=>String(x??'').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,max);
function channels(){return ['email','whatsapp'];}
async function enqueueOwnerNotice(event,summary,link='',detail={},dedupe='',options={}){
 const jobs=[];const message=clean(summary,1400);
 for(const channel of (options.channels||channels()).filter(x=>['email','whatsapp'].includes(x))){
  try{
   const key=dedupe?`${dedupe}:${channel}`:undefined;
   const job=await Notification.create({event:clean(event,80),channel,summary:message,link:clean(link,800),detail,
    ...(key?{dedupeKey:key}:{})});jobs.push(job);
  }catch(e){if(e.code===11000&&dedupe){const existing=await Notification.findOne({dedupeKey:`${dedupe}:${channel}`});if(existing)jobs.push(existing);}else console.error('[notification] Failed to enqueue:',e.name||'Error');}
 }
 return jobs;
}
function adminLink(path=''){
 const base=(process.env.FRONTEND_URL||process.env.SITE_URL||'').replace(/\/+$/,'');
 return base?`${base}/admin${path}`:'/admin';
}
async function sendEmailAlert(job){
 // This branch is only for the new once-per-session chat event; form alerts keep their provider/recipient logic.
 if(job.event==='New chat started on website'){
  const to=process.env.CHAT_NOTIFY_EMAIL||'coffeecodehub@gmail.com';
  const detail=job.detail||{};
  const body=`New chat started on website\n\nSession ID: ${String(detail.sessionId||'')}\nTimestamp: ${String(detail.timestamp||job.createdAt?.toISOString()||'')}\nFirst message:\n${String(detail.firstMessage||'')}\n\nVisitor: ${String(detail.name||'Not supplied')}\nEmail: ${String(detail.email||'')}\nPhone: ${String(detail.phone||'')}\nPage: ${String(detail.pageUrl||'')}\nAdmin: ${String(job.link||'')}`;
  const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const result=await sendEmail({to,subject:'New chat started on website',text:body,html:`<pre style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${escape(body)}</pre>`});
  return result.id;
 }
 const to=process.env.NOTIFICATION_EMAIL||process.env.OWNER_EMAIL;
 if(!to)throw new Error('NOTIFICATION_EMAIL is not configured');
 const details=Object.entries(job.detail||{}).slice(0,40).map(([k,v])=>`${clean(k,60)}: ${clean(Array.isArray(v)?v.join(', '):typeof v==='object'?JSON.stringify(v):v,400)}`).join('\n');
 const body=`${job.event.toUpperCase()}\n${job.summary}\n\n${details}\n\nAdmin: ${job.link}\nTime: ${job.createdAt.toISOString()}`;
 const result=await sendEmail({to,subject:`CoffeeCODEHub • ${clean(job.event,80)}`,text:body,html:`<pre style="font:14px/1.6 Arial,sans-serif;white-space:pre-wrap">${body.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</pre>`});
 return result.id;
}
function whatsappProvider(){return (process.env.OWNER_WHATSAPP_PROVIDER||'meta').toLowerCase();}
async function sendWhatsAppAlert(job,fetcher=fetch){
 if(process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true')throw new Error('Outbound notifications are disabled for local testing.');
 const to=normalizeNumber(process.env.WHATSAPP_NOTIFY_TO||'923114909975');
 const params=[clean(job.event,100),clean(job.summary,900),clean(job.link||'Open admin dashboard',450)];
 if(whatsappProvider()==='twilio'){
  const sid=process.env.TWILIO_ACCOUNT_SID,token=process.env.TWILIO_AUTH_TOKEN,from=process.env.TWILIO_WHATSAPP_FROM,contentSid=process.env.TWILIO_CONTENT_SID;
  if(!sid||!token||!from||!contentSid)throw new Error('Twilio WhatsApp ContentSid/credentials not configured');
  const body=new URLSearchParams({From:`whatsapp:+${normalizeNumber(from)}`,To:`whatsapp:+${to}`,ContentSid:contentSid,ContentVariables:JSON.stringify({'1':params[0],'2':params[1],'3':params[2]})});
  let response;
  try{response=await fetcher(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,{method:'POST',headers:{Authorization:'Basic '+Buffer.from(sid+':'+token).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(10000)});}
  catch{throw Object.assign(new Error('Twilio WhatsApp request outcome is unknown; check the provider receipt before retrying.'),{ambiguous:true});}
  const data=await response.json().catch(()=>({}));if(!response.ok||!data.sid)throw Object.assign(new Error('Twilio WhatsApp request rejected or receipt missing: '+response.status),{ambiguous:response.ok||response.status>=500});
  return data.sid;
 }
 if(whatsappProvider()!=='meta')throw new Error('Unsupported WhatsApp provider. Choose meta or twilio.');
 const version=process.env.WHATSAPP_API_VERSION,numberId=process.env.WHATSAPP_PHONE_NUMBER_ID,token=process.env.WHATSAPP_ACCESS_TOKEN,name=process.env.OWNER_WHATSAPP_TEMPLATE_NAME||'coffeecodehub_owner_alert';
 if(!/^v\d+\.\d+$/.test(version||'')||!/^\d+$/.test(numberId||'')||!token||!/^[a-z0-9_]+$/.test(name))throw new Error('WhatsApp Meta credentials or approved owner alert template are missing');
 const payload={messaging_product:'whatsapp',to,type:'template',template:{name,language:{code:process.env.OWNER_WHATSAPP_TEMPLATE_LANGUAGE||'en'},components:[{type:'body',parameters:params.map(text=>({type:'text',text}))}]}};
 let response;
 try{response=await fetcher(`https://graph.facebook.com/${version}/${numberId}/messages`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000)});}catch{throw Object.assign(new Error('WhatsApp request timeout; delivery state uncertain'),{ambiguous:true});}
 const data=await response.json().catch(()=>({}));if(!response.ok||!data.messages?.[0]?.id)throw Object.assign(new Error(`WhatsApp rejected alert or receipt missing (${response.status}). Verify approved 3-variable template`),{ambiguous:response.ok||response.status>=500});
 return data.messages[0].id;
}
let running=false,timer=null;
async function processNotifications({limit=8}={}){
 if(process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true')return 0;
 if(running)return 0;running=true;let handled=0;
 try{
  // A process may die after a provider accepts delivery but before our receipt is saved.
  // An expired delivery lease is uncertain, not evidence that nothing was sent.
  await Notification.updateMany({state:'sending',lockedAt:{$lt:new Date(Date.now()-120000)}},{$set:{state:'ambiguous',lastError:'Delivery worker stopped before recording a receipt. Check the provider before retrying.'}});
  for(let i=0;i<limit;i++){
   const now=new Date();let job=await Notification.findOneAndUpdate({state:'queued',nextAttemptAt:{$lte:now}},{$set:{state:'sending',lockedAt:now},$inc:{attempts:1}},{sort:{createdAt:1},returnDocument:'after'});
   if(!job)break;handled++;
   try{
    const id=job.channel==='email'?await sendEmailAlert(job):await sendWhatsAppAlert(job);
    job.state='sent';job.providerId=clean(id,200);job.sentAt=new Date();job.lastError='';
   }catch(e){
    console.error('[owner-notify] Delivery failed:',job.channel,job.event,clean(e.message,200));
    job.lastError=clean(e.message,500);
    if(e.ambiguous){job.state='ambiguous';} // No blind retry of possibly accepted WhatsApp notifications.
    else if(job.attempts>=5)job.state='failed';
    else{job.state='queued';job.nextAttemptAt=new Date(Date.now()+Math.min(3600000,15000*Math.pow(2,job.attempts-1)));}
   }
   await job.save();
  }
 }finally{running=false;}
 return handled;
}
function start(){if(timer)return;timer=setInterval(()=>processNotifications().catch(e=>console.error('[owner-notify]',e.message)),10000);timer.unref?.();}
function stop(){if(timer)clearInterval(timer);timer=null;}
module.exports={enqueueOwnerNotice,processNotifications,sendWhatsAppAlert,sendEmailAlert,start,stop,adminLink};
