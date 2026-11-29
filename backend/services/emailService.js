const {Resend}=require('resend');
const nodemailer=require('nodemailer');
const {validEmail}=require('../utils/validation');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sender(){return process.env.EMAIL_FROM||'CoffeeCODEHub <info@coffecodehub.com>';}
function deliveryError(provider,{ambiguous=false,status,code}={}){
 const detail=Number.isInteger(status)?` (status ${status})`:'';
 return Object.assign(new Error(ambiguous?`${provider} delivery outcome is unknown${detail}. Check the provider receipt before retrying.`:`${provider} rejected or could not start the email${detail}. Check the sender, credentials and recipient.`),{ambiguous,provider,...(Number.isInteger(status)?{providerStatus:status}:{}),...(code?{code}:{})});
}
function smtpAmbiguous(e){
 // Nodemailer labels socket failures CONN even after it has transmitted DATA.
 // Only an explicit rejection or a known pre-transmission failure proves no send.
 if(Number(e?.responseCode)>=400&&Number(e.responseCode)<600)return false;
 if(['EAUTH','ENOAUTH','EOAUTH2','EDNS','EENVELOPE','ECONFIG','ETLS'].includes(e?.code))return false;
 if(['ECONNREFUSED','ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH'].includes(e?.code)||['ECONNREFUSED','ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH'].includes(e?.originalCode))return false;
 if(['CONNECT_TIMEOUT','GREETING_TIMEOUT','UPGRADE_TIMEOUT'].includes(e?.timeoutType))return false;
 return true;
}
async function sendEmail({to,subject,html,text,attachments=[]}){
 if(process.env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true')throw new Error('Outbound notifications are disabled for local testing.');
 if(!validEmail(to))throw new Error('The recipient email address is invalid.');
 if(process.env.RESEND_API_KEY){
  const client=new Resend(process.env.RESEND_API_KEY);
  const payload={from:sender(),to,subject,html,text,attachments:attachments.map(a=>({filename:a.filename,content:Buffer.from(a.content).toString('base64')}))};
  let result;
  try{result=await client.emails.send(payload,{signal:AbortSignal.timeout(15000)});}
  catch{throw deliveryError('Resend',{ambiguous:true});}
  const {data,error}=result||{};
  if(error){const status=Number(error.statusCode)||undefined;throw deliveryError('Resend',{status,ambiguous:!status||status>=500});}
  if(typeof data?.id!=='string'||!data.id.trim())throw deliveryError('Resend',{ambiguous:true});
  return {id:data.id,provider:'resend'};
 }
 if(process.env.SMTP_HOST&&process.env.SMTP_USER&&process.env.SMTP_PASS){
  const transporter=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:process.env.SMTP_SECURE==='true',auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
  let result;
  try{result=await transporter.sendMail({from:sender(),to,subject,html,text,attachments});}
  catch(e){throw deliveryError('SMTP',{ambiguous:smtpAmbiguous(e),status:Number(e?.responseCode)||undefined,code:/^[A-Z0-9_]{1,40}$/.test(e?.code||'')?e.code:undefined});}
  if(!result?.accepted?.length)throw deliveryError('SMTP');
  if(typeof result.messageId!=='string'||!result.messageId.trim())throw deliveryError('SMTP',{ambiguous:true});
  return {id:result.messageId,provider:'smtp'};
 }
 throw new Error('Email is not configured. Set RESEND_API_KEY or SMTP credentials and EMAIL_FROM.');
}
const wrap=body=>`<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#172033;line-height:1.7"><h2 style="color:#1d4ed8">CoffeeCODEHub</h2>${body}<hr style="border:0;border-top:1px solid #dbe5f3"/><p>Regards,<br/>CoffeeCODEHub Team</p></div>`;
async function sendLeadEmail(lead){if(!validEmail(process.env.NOTIFICATION_EMAIL))throw new Error('NOTIFICATION_EMAIL is not configured.');const rows=Object.entries(lead.formData||{}).map(([k,v])=>`<tr><th style="text-align:left;padding:8px">${esc(k)}</th><td style="padding:8px">${esc(Array.isArray(v)?v.join(', '):v)}</td></tr>`).join('');return sendEmail({to:process.env.NOTIFICATION_EMAIL,subject:`New request — ${lead.clientName} (${lead.requestId||'Website'})`,html:wrap(`<h3>New project inquiry</h3><p><b>Name:</b> ${esc(lead.clientName)}<br/><b>Email:</b> ${esc(lead.email)}<br/><b>Phone:</b> ${esc(lead.phone)}<br/><b>Service:</b> ${esc(lead.selectedService)}<br/><b>Reference:</b> ${esc(lead.requestId)}</p><p>${esc(lead.projectScopeDetails)}</p><table>${rows}</table>`)});}
async function sendClientConfirmation(lead){return sendEmail({to:lead.email,subject:`CoffeeCODEHub — Request received (${lead.requestId||'Inquiry'})`,html:wrap(`<p>Hi ${esc(lead.clientName)},</p><p>We have received your inquiry about ${esc(lead.selectedService||'our services')}. Our team will review the details and respond.</p><p>Reference: ${esc(lead.requestId)}</p>`)});}
async function sendApplicationEmail(application,url,{assigned=false}={}){return sendEmail({to:application.email,subject:assigned?'CoffeeCODEHub — Your assessment is ready':'CoffeeCODEHub — Application received',html:wrap(`<p>Hi ${esc(application.fullName)},</p><p>${assigned?'Your role-relevant assessment is ready. Open your private portal to complete it or view your recorded result.':'Your application has been received. Open your private portal to view the available assessment and application status.'}</p><p><b>Role:</b> ${esc(application.desiredRole)}</p>${assigned&&application.assignedTest?.dueDate?`<p>Due: ${esc(new Date(application.assignedTest.dueDate).toISOString())}</p>`:''}<p><a style="display:inline-block;padding:12px 20px;background:#1d4ed8;color:#fff;text-decoration:none;border-radius:8px" href="${esc(url)}">Open private application portal</a></p><p>Keep this private link for later. If you recover access by email, use your new recovery link.</p>`),text:`Hi ${application.fullName}, ${assigned?'your assessment is ready':'your application has been received'}. Private portal: ${url}`});}
async function sendCertificateEmail(application,pdf){const base=(process.env.FRONTEND_URL||process.env.CLIENT_URL?.split(',')[0]||process.env.SITE_URL||'http://localhost:3000').trim().replace(/\/+$/,'');const url=`${base}/certificate/${application._id}`;return sendEmail({to:application.email,subject:`CoffeeCODEHub — Your certificate (${application.certificate.certificateNumber})`,html:wrap(`<p>Hi ${esc(application.certificate.recipientName||application.fullName)},</p><p>Your CoffeeCODEHub certificate has been issued after admin approval. The PDF is attached.</p><p>Certificate number: <b>${esc(application.certificate.certificateNumber)}</b></p><p><a href="${esc(url)}">View and verify your certificate</a></p>`),text:`Your certificate is attached. Verify it at ${url}`,attachments:[{filename:`${application.certificate.certificateNumber}.pdf`,content:Buffer.from(pdf),contentType:'application/pdf'}]});}
function emailConfigured(){return !!(process.env.RESEND_API_KEY || (process.env.SMTP_HOST&&process.env.SMTP_USER&&process.env.SMTP_PASS));}
async function sendPortalRecoveryEmail(to,url){return sendEmail({to,subject:'CoffeeCODEHub — Restore your application access',html:wrap(`<p>You requested access to your CoffeeCODEHub application and certificate status.</p><p><a href="${esc(url)}">Restore private access</a></p><p>This link expires in 20 minutes and can be used once. Continuing replaces earlier application links. If you did not request it, ignore this email; existing access is unchanged.</p>`),text:`Restore access: ${url} . Expires in 20 minutes. Ignore if you did not request this.`});}
module.exports={emailConfigured,sendPortalRecoveryEmail,sendEmail,sendLeadEmail,sendClientConfirmation,sendApplicationEmail,sendCertificateEmail,escapeHtml:esc};
