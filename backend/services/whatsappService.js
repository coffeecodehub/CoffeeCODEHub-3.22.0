const DEFAULT_RECIPIENT='923114909975';
function normalizeNumber(value=DEFAULT_RECIPIENT){let number=String(value).replace(/\D/g,'');if(number.startsWith('00'))number=number.slice(2);if(/^03\d{9}$/.test(number))number='92'+number.slice(1);if(!/^[1-9]\d{6,14}$/.test(number))throw new Error('Configure a valid WhatsApp destination with country code.');return number;}
function whatsappConfig(){
  let recipient;try{recipient=normalizeNumber(process.env.WHATSAPP_NOTIFY_TO||DEFAULT_RECIPIENT);}catch{return {ready:false,recipient:DEFAULT_RECIPIENT,reason:'Invalid notification recipient.'};}
  const ready=!!(process.env.WHATSAPP_ACCESS_TOKEN&&/^\d+$/.test(process.env.WHATSAPP_PHONE_NUMBER_ID||'')&&/^v\d+\.\d+$/.test(process.env.WHATSAPP_API_VERSION||'')&&/^[a-z0-9_]+$/.test(process.env.WHATSAPP_TEMPLATE_NAME||''));
  return {ready,recipient,reason:ready?'':'WhatsApp API credentials, API version and approved inquiry template are required.'};
}
function inquiryLines(lead){const extra=lead.formData||{};return [
 `Reference: ${lead.requestId}`,`Name: ${lead.clientName}`,`Email: ${lead.email}`,`Phone: ${lead.phone}`,
 `Company: ${lead.companyName||'Not supplied'}`,`Location: ${extra.city||'Not supplied'}`,`Service: ${lead.selectedService}`,
 `Project: ${lead.projectScopeDetails}`,`Budget: ${lead.estimatedBudget}`,`Timeline: ${lead.timeline}`,
 `References: ${extra.referenceLinks||'None'}`,`Preferred contact: ${extra.contactPreference||'Not supplied'}`];}
function manualLink(lead){return `https://wa.me/${whatsappConfig().recipient}?text=${encodeURIComponent('CoffeeCODEHub project inquiry\n'+inquiryLines(lead).join('\n'))}`;}
function templatePayload(lead){const config=whatsappConfig();if(!config.ready)throw new Error(config.reason);
 // Matches the seven positional body parameters documented in docs/AI-WHATSAPP.md.
 const p=[lead.requestId,lead.clientName,`${lead.email} | ${lead.phone}`,
  `${lead.selectedService} | ${lead.companyName||'Individual'} | ${lead.formData?.city||''}`,
  lead.projectScopeDetails,`${lead.estimatedBudget} | ${lead.timeline}`,
  `${lead.formData?.referenceLinks||'No references'} | Contact: ${lead.formData?.contactPreference||'WhatsApp'}`];
 return {messaging_product:'whatsapp',biz_opaque_callback_data:lead.callbackData||lead.requestId,to:config.recipient,type:'template',template:{name:process.env.WHATSAPP_TEMPLATE_NAME,language:{code:process.env.WHATSAPP_TEMPLATE_LANGUAGE||'en'},components:[{type:'body',parameters:p.map(text=>({type:'text',text:String(text).replace(/\s+/g,' ').trim()}))}]}};
}
async function sendInquiry(lead,fetcher=fetch){
 if(process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true')throw new Error('Outbound notifications are disabled for local testing.');
 const payload=templatePayload(lead);
 let response;
 try {response=await fetcher(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,{method:'POST',headers:{Authorization:`Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),body:JSON.stringify(payload)});}catch{const e=new Error('Provider response was not received. Delivery is unknown; verify before retrying.');e.ambiguous=true;throw e;}
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const e=new Error(`WhatsApp rejected the request (${response.status}; code ${Number(data.error?.code)||'unavailable'}). Check the approved template, credentials and recipient eligibility.`);e.status=response.status;if(response.status>=500)e.ambiguous=true;throw e;}
 if(!data.messages?.[0]?.id){const e=new Error('WhatsApp returned no message identifier. Delivery is unknown.');e.ambiguous=true;throw e;}
 return {id:data.messages[0].id,status:'accepted'}; // Acceptance is NOT a delivery receipt.
}
module.exports={DEFAULT_RECIPIENT,normalizeNumber,whatsappConfig,inquiryLines,manualLink,templatePayload,sendInquiry};
