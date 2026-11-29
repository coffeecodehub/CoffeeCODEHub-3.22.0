'use strict';
// Official REST APIs only. OAuth uses an account the owner explicitly connects in the admin.
const {email,error,mime,assertLive,text}=require('./policy');
const {seal,open,key}=require('./crypto');
const crypto=require('node:crypto');
const SCOPES=['https://www.googleapis.com/auth/gmail.send','https://www.googleapis.com/auth/gmail.readonly','https://www.googleapis.com/auth/calendar.events','https://www.googleapis.com/auth/calendar.events.freebusy'];
function oauthConfig(env=process.env){
 key(env);const client=env.CCH_GOOGLE_CLIENT_ID,secret=env.CCH_GOOGLE_CLIENT_SECRET,redirect=env.CCH_GOOGLE_REDIRECT_URI;
 if(!client||!secret||!redirect)throw error('Configure the Google OAuth client and callback URI on the backend first.',409);
 const u=new URL(redirect);if(u.pathname!=='/api/sales-agent/oauth/callback'||u.search||u.hash||u.username||!(u.protocol==='https:'||env.NODE_ENV!=='production'&&u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))throw error('OAuth callback must use HTTPS in production and the documented callback path.',409);
 return {client,secret,redirect};
}
function authUrl(state,env=process.env){const c=oauthConfig(env),u=new URL('https://accounts.google.com/o/oauth2/v2/auth');u.search=new URLSearchParams({client_id:c.client,redirect_uri:c.redirect,response_type:'code',access_type:'offline',prompt:'consent',include_granted_scopes:'true',scope:SCOPES.join(' '),state}).toString();return u.href;}
async function jsonRequest(url,options={},fetcher=fetch){
 let response;try{response=await fetcher(url,{...options,redirect:'error',signal:options.signal||AbortSignal.timeout(20000)});}catch{throw error('Google connection failed or timed out. External action outcome may be unknown.',502);}
 let raw='';const reader=response.body?.getReader?.();
 if(reader){let size=0;const chunks=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>5_000_000){await reader.cancel();throw error('Google response exceeded the safety limit.',502);}chunks.push(Buffer.from(value));}raw=Buffer.concat(chunks).toString('utf8');}finally{reader.releaseLock();}}
 else raw=await response.text();
 if(raw.length>5_000_000)throw error('Google response exceeded the safety limit.',502);
 if(!response.ok){const err=error(`Google API request failed (HTTP ${response.status}). Reconnect or check API permissions and quotas.`,502);err.providerStatus=response.status;throw err;}
 if(!raw)return {};try{return JSON.parse(raw);}catch{throw error('Google returned an invalid response.',502);}
}
function tokenRequest(values,fetcher){return jsonRequest('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values).toString()},fetcher);}
async function exchange(code,{fetcher=fetch,env=process.env}={}){
 const c=oauthConfig(env);if(typeof code!=='string'||code.length>4096)throw error('Invalid OAuth code.');
 const tokens=await tokenRequest({client_id:c.client,client_secret:c.secret,redirect_uri:c.redirect,code,grant_type:'authorization_code'},fetcher);
 if(!tokens.refresh_token||!tokens.access_token)throw error('Offline access was not granted. Reconnect with consent.',409);
 const scopes=String(tokens.scope||'').split(' ');if(SCOPES.some(s=>!scopes.includes(s)))throw error('All requested Gmail/Calendar permissions are required for this single-account workflow.',409);
 const profile=await jsonRequest('https://gmail.googleapis.com/gmail/v1/users/me/profile',{headers:{Authorization:`Bearer ${tokens.access_token}`}},fetcher);
 return {email:email(profile.emailAddress),scopes,tokens:seal({refreshToken:tokens.refresh_token},env)};
}
function decodeMessage(m){
 const headers={};for(const h of m.payload?.headers||[])headers[String(h.name).toLowerCase()]=String(h.value).slice(0,6000);
 let plain='',html='',delivery='';const walk=(p,depth=0)=>{if(!p||depth>10)return;if(p.filename)return;if(p.body?.data){const value=Buffer.from(p.body.data,'base64url').toString('utf8');if(p.mimeType==='message/delivery-status')delivery+=value+'\n';else if(p.mimeType==='text/plain')plain+=value+'\n';else if(p.mimeType==='text/html')html+=value+'\n';}for(const x of (p.parts||[]).slice(0,30))walk(x,depth+1);};walk(m.payload);
 if(!plain)plain=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<br\s*\/?\s*>|<\/p>/gi,'\n').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
 let from='';try{from=email((headers.from?.match(/<([^<>]+)>/)||[])[1]||headers.from);}catch{}
 return {id:String(m.id||''),threadId:String(m.threadId||''),from,subject:headers.subject||'',text:text(plain,16000),headers,internalDate:Number(m.internalDate)||0,messageId:headers['message-id']||'',labels:m.labelIds||[],failedRecipients:[...delivery.matchAll(/Final-Recipient:\s*rfc822;\s*([^\s<>]+)/gi)].map(x=>{try{return email(x[1]);}catch{return '';}}).filter(Boolean),tooLarge:plain.length>16000};
}
class GoogleProvider {
 constructor({models,fetcher=fetch,env=process.env}={}){this.models=models||require('../../models/SalesAutomation');this.fetcher=fetcher;this.env=env;this.access=null;this.expiry=0;this.account=null;}
 invalidate(){this.access=null;this.expiry=0;this.account=null;this.identity=null;}
 async load(){
  const a=await this.models.Account.findOne({key:'google'}).select('+tokens').lean();
  if(!a?.tokens){this.invalidate();throw error('Connect the dedicated Gmail/Calendar account first.',409);}
  const identity=crypto.createHash('sha256').update([String(a._id),a.email,a.tokens,String(a.connectedAt||'')].join('|')).digest('hex');
  if(this.identity!==identity){this.invalidate();this.identity=identity;}
  this.account=a;return a;
 }
 async token(){
  const a=await this.load(),identity=this.identity;
  if(this.access&&Date.now()<this.expiry)return this.access;
  const c=oauthConfig(this.env),t=open(a.tokens,this.env);
  const r=await tokenRequest({client_id:c.client,client_secret:c.secret,refresh_token:t.refreshToken,grant_type:'refresh_token'},this.fetcher);
  if(!r.access_token)throw error('Google access token unavailable; reconnect.',409);
  await this.load();if(this.identity!==identity)throw error('Connected Google account changed during authorisation; action cancelled.',409);
  this.access=r.access_token;this.expiry=Date.now()+Math.max(30,Math.min(3500,Number(r.expires_in)||3000)-60)*1000;return this.access;
 }
 async call(base,path,{method='GET',body,expectedIdentity}={}){const access=await this.token();if(expectedIdentity&&expectedIdentity!==this.identity)throw error('Mailbox changed; no message sent.',409);return jsonRequest(`${base}${path}`,{method,headers:{Authorization:`Bearer ${access}`,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})},this.fetcher);}
 async thread(id){if(!/^[a-z0-9]+$/i.test(id))throw error('Invalid mail thread identifier.');const r=await this.call('https://gmail.googleapis.com/gmail/v1','/users/me/threads/'+encodeURIComponent(id)+'?format=full');return (r.messages||[]).slice(-200).map(decodeMessage);}
 async send(values){assertLive(this.env);const a=await this.load();const identity=this.identity,raw=mime({...values,from:a.email});return this.call('https://gmail.googleapis.com/gmail/v1','/users/me/messages/send',{method:'POST',body:raw,expectedIdentity:identity});}
 async reconcile(messageId){const q='in:sent rfc822msgid:'+messageId.replace(/^<|>$/g,'');const result=await this.call('https://gmail.googleapis.com/gmail/v1','/users/me/messages?maxResults=10&q='+encodeURIComponent(q));if((result.messages||[]).length>1)throw error('More than one sent message matches. Human review required.',409);return result.messages?.[0]||null;}
 async bounces(){const r=await this.call('https://gmail.googleapis.com/gmail/v1','/users/me/messages?maxResults=20&q='+encodeURIComponent('newer_than:7d {from:mailer-daemon from:postmaster}'));const rows=[];for(const m of r.messages||[]){const data=await this.call('https://gmail.googleapis.com/gmail/v1','/users/me/messages/'+encodeURIComponent(m.id)+'?format=full');rows.push(decodeMessage(data));}return rows;}
 async busy(calendarId,start,end){const r=await this.call('https://www.googleapis.com/calendar/v3','/freeBusy',{method:'POST',body:{timeMin:start,timeMax:end,items:[{id:calendarId}]}});const c=r.calendars?.[calendarId];if(!c||c.errors?.length||!Array.isArray(c.busy))throw error('Calendar availability could not be verified. No slot may be confirmed.',409);return c.busy;}
 async getEvent(calendarId,id){try{return await this.call('https://www.googleapis.com/calendar/v3',`/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(id)}`);}catch(e){if(e.providerStatus===404)return null;throw e;}}
 async book({calendarId,id,slot,recipient,settings,thread}){assertLive(this.env);const body={id,summary:'CoffeeCODEHub project consultation',description:'A consultation requested by the recipient. No price, scope or delivery commitment has been agreed.',start:{dateTime:slot.start,timeZone:settings.teamTimezone},end:{dateTime:slot.end,timeZone:settings.teamTimezone},attendees:[{email:email(recipient)}],conferenceData:{createRequest:{requestId:id,conferenceSolutionKey:{type:'hangoutsMeet'}}},extendedProperties:{private:{cchThread:String(thread)}}};
  try{return await this.call('https://www.googleapis.com/calendar/v3',`/calendars/${encodeURIComponent(calendarId)}/events?conferenceDataVersion=1&sendUpdates=all`,{method:'POST',body});}catch(e){if(e.providerStatus===409){const existing=await this.getEvent(calendarId,id);if(existing)return existing;}throw e;}
 }
}
module.exports={SCOPES,oauthConfig,authUrl,jsonRequest,exchange,decodeMessage,GoogleProvider};
