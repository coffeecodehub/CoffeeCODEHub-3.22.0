'use strict';
const express=require('express'),crypto=require('node:crypto'),rateLimit=require('express-rate-limit');
const auth=require('../middleware/auth'),activeAdmin=require('../middleware/activeAdmin');
const db=require('../models/SalesAutomation'),Company=require('../models/SalesCompany'),Admin=require('../models/Admin');
const p=require('../services/autopilot/policy'),google=require('../services/autopilot/google'),vault=require('../services/autopilot/crypto');
const {getEngine}=require('../services/autopilot/engine');
const {id}=require('../services/salesWorkspace');
const router=express.Router();
router.use((req,res,next)=>{res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');next();});
const safe=fn=>async(req,res)=>{try{const data=await fn(req,res);if(!res.headersSent)res.json({success:true,data});}catch(e){if(!res.headersSent)res.status(e.status>=400&&e.status<600?e.status:500).json({success:false,message:e.status?e.message:'Sales action failed. Check server configuration and try again.'});}};
const cookieOptions={httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/api/sales-agent/oauth/callback',maxAge:600000};
function cookie(req,name){for(const part of String(req.headers.cookie||'').split(';')){const [k,...v]=part.trim().split('=');if(k===name)return v.join('=');}return '';}
const publicRate=rateLimit({windowMs:60000,limit:60,standardHeaders:true,legacyHeaders:false});
router.get('/oauth/callback',publicRate,safe(async(req,res)=>{
 const state=String(req.query.state||''),binding=cookie(req,'cch_sales_oauth');
 if(!/^[a-f0-9]{64}$/.test(state)||!/^[a-f0-9]{64}$/.test(binding))throw p.error('OAuth state/browser binding is missing.',400);
 const match=await db.OAuth.findOneAndUpdate({hash:p.tokenHash(state),browserHash:p.tokenHash(binding),usedAt:null,expiresAt:{$gt:new Date()}},{$set:{usedAt:new Date()}},{returnDocument:'after'});
 res.clearCookie('cch_sales_oauth',cookieOptions);if(!match)throw p.error('OAuth link expired, was used already, or belongs to another browser.',400);
 const admin=await Admin.findById(match.admin).lean();if(!admin||admin.isActive!==true||admin.role!=='admin')throw p.error('Admin account is no longer active.',403);
 if(req.query.error)throw p.error('Google access was declined. Nothing was connected.',400);
 const result=await google.exchange(req.query.code);
 // Replacing a mailbox while threads exist would mix identities: require the same address.
 const old=await db.Account.findOne({key:'google'}).lean(),workspace=await getEngine().settings();
 const priorEmail=workspace.mailboxEmail||old?.email;
 const hasThreads = await db.Thread.countDocuments();
 if(hasThreads&&priorEmail&&priorEmail!==result.email)throw p.error('Reconnect the original mailbox for these conversations.',409);
 if(hasThreads&&!priorEmail){
  const [mailThreads,transmissions]=await Promise.all([
   db.Thread.countDocuments({gmailThreadId:{$exists:true}}),
   db.Message.countDocuments({state:{$in:['sending','sent','received','handled','uncertain']}})
  ]);
  if(mailThreads||transmissions)throw p.error('Existing mailbox activity must be matched to its original account before reconnecting.',409);
 }
 await db.Account.findOneAndUpdate({key:'google'},{$set:{...result,connectedBy:match.admin,connectedAt:new Date(),lastError:''}},{upsert:true,returnDocument:'after'});
 await getEngine().settings();await db.Settings.updateOne({key:'global'},{$set:{paused:true,policyConfirmed:false,mailboxEmail:result.email},$inc:{revision:1}});
 let back='';
 try{
  const front=new URL(process.env.FRONTEND_URL||process.env.CLIENT_URL||'http://localhost:3000');
  if(['https:','http:'].includes(front.protocol)){
   const adminUrl=new URL('/admin?section=AI%20Sales&sales=connection',front.origin);
   back='<p><a href="'+adminUrl.href.replaceAll('&','&amp;')+'">Return to AI Sales settings</a></p>';
  }
 }catch{}
 res.type('html').send('<!doctype html><html><head><meta charset="utf-8"><title>Account connected</title></head><body><h1>Google account connected</h1><p>Return to your admin to review the sending rules. The agent is paused.</p>'+back+'</body></html>');
}));
router.get('/unsubscribe',publicRate,safe(async(req,res)=>{
 const token=String(req.query.t||'');if(!/^[a-f0-9]{64}$/.test(token))throw p.error('Invalid opt-out link.',400);
 // GET is read-only, because email security scanners visit links automatically.
 res.type('html').send(`<!doctype html><html><head><meta charset="utf-8"><title>Stop CoffeeCODEHub emails</title></head><body><h1>Stop CoffeeCODEHub outreach</h1><p>Confirm to stop further messages from this sales conversation.</p><form method="post"><input type="hidden" name="confirm" value="yes"><button type="submit">Stop messages</button></form></body></html>`);
}));
router.post('/unsubscribe',publicRate,safe(async(req,res)=>{
 const token=String(req.query.t||'');if(!/^[a-f0-9]{64}$/.test(token))throw p.error('Invalid opt-out link.',400);
 if(req.body?.confirm!=='yes'&&req.body?.['List-Unsubscribe']!=='One-Click')throw p.error('Confirmation required.',400);
 const thread=await db.Thread.findOne({unsubHash:p.tokenHash(token)}).lean();if(thread)await getEngine().suppress(thread,'unsubscribe-link');
 res.type('text/plain').send('Unsubscribe recorded. No further automated messages will be sent to this contact.');
}));
router.use(auth,activeAdmin);
router.use(rateLimit({windowMs:60000,limit:100,standardHeaders:true,legacyHeaders:false}));
function confirm(req){if(req.body?.confirm!==true)throw p.error('Explicit confirmation required.');}
// The command center creates bounded research plans. It never activates global
// email transport; existing approved campaign/contact checks still own delivery.
router.get('/command-center',safe(()=>require('../services/salesCommandCenter').getController().overview()));
router.post('/command/preview',safe(req=>require('../services/salesCommandCenter').getController().preview(req.body)));
router.post('/command/start',safe(async req=>{
 const service=require('../services/salesCommandCenter');
 const mission=await service.getController().startMission(req.body,req.admin.id);
 service.kick();return mission;
}));
router.get('/missions/:id',safe(req=>require('../services/salesCommandCenter').getController().detail(req.params.id)));
router.post('/missions/:id/state',safe(async req=>{
 const service=require('../services/salesCommandCenter');
 const mission=await service.getController().setState(req.params.id,req.body);
 if(mission.status==='running')service.kick();return mission;
}));
router.get('/overview',safe(async()=>{
 const s=await getEngine().settings(),account=await db.Account.findOne({key:'google'}).select('-tokens').lean();let oauthReady=true;try{google.oauthConfig();}catch{oauthReady=false;}
 const [campaigns,contacts,threads,events,pending]=await Promise.all([db.Campaign.find().sort({createdAt:-1}).limit(100).lean(),db.Contact.find().sort({createdAt:-1}).limit(200).populate('company','name website status').lean(),db.Thread.find().select('-unsubCipher -unsubHash').sort({updatedAt:-1}).limit(100).populate('contact','name email timezone suppressedAt').populate('company','name website').lean(),db.Event.find().sort({createdAt:-1}).limit(60).lean(),db.Message.countDocuments({state:{$in:['queued','sending','uncertain']}})]);
 return {settings:p.publicSettings(s),mode:p.runtimeMode(),liveTransportAllowed:p.liveEnabled(),worker:process.env.CCH_AUTOPILOT_WORKER||'off',account:account?{email:account.email,connectedAt:account.connectedAt}:null,oauthReady,campaigns,contacts,threads,events,pending,limits:{campaigns:100,contacts:200,threads:100,events:60},counts:{campaigns:await db.Campaign.countDocuments(),contacts:await db.Contact.countDocuments(),threads:await db.Thread.countDocuments()}};
}));
router.put('/settings',safe(async req=>{
 const s=await getEngine().settings();if(req.body?.revision!==s.revision)throw p.error('Settings changed. Refresh before saving.',409);
 const v=p.validateSettings(req.body,s.toObject?s.toObject():s);for(const k of ['_id','createdAt','updatedAt','__v','revision'])delete v[k];
 const saved=await db.Settings.findOneAndUpdate({key:'global',revision:s.revision},{$set:v,$inc:{revision:1}},{returnDocument:'after'});if(!saved)throw p.error('Settings changed in another session.',409);await getEngine().event('settings-saved','Policy edited. Global automation paused and campaign approvals invalidated.');return p.publicSettings(saved);
}));
router.post('/pause',safe(async req=>{confirm(req);await getEngine().settings();await db.Settings.updateOne({key:'global'},{$set:{paused:true}});await getEngine().event('paused','Owner paused automated external actions.');return {paused:true,note:'Already transmitted requests cannot be recalled; inbound opt-out processing can continue.'};}));
router.post('/activate',safe(async req=>{
 confirm(req);if(req.body?.phrase!=='ENABLE CONTROLLED OUTREACH')throw p.error('Type the exact activation phrase.');p.assertLive();
 const s=await getEngine().settings();if(s.revision!==req.body.revision)throw p.error('Settings changed. Refresh before activation.',409);
 if(!s.postalAddress||s.postalAddress.length<12)throw p.error('Set a real business postal address for the email footer.');
 const origin=new URL(process.env.CCH_PUBLIC_API_URL||'');if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.username||origin.password||origin.hash||origin.search)throw p.error('A public HTTPS API origin is required for opt-out links.');
 google.oauthConfig();if(!await db.Account.findOne({key:'google'}).lean())throw p.error('Connect Google first.',409);
 if(req.body.providerPolicyConfirmed!==true)throw p.error('Confirm provider policy, recipient permission and sender authentication checks.');
 const saved=await db.Settings.findOneAndUpdate({key:'global',revision:s.revision},{$set:{paused:false,policyConfirmed:true,approvedBy:req.admin.id,approvedAt:new Date()}},{returnDocument:'after'});
 if(!saved)throw p.error('Settings changed. Refresh.',409);await getEngine().event('activated','Owner approved bounded automatic sending/replies under current settings.');return {paused:false};
}));
router.post('/google/connect',safe(async(req,res)=>{
 confirm(req);const state=crypto.randomBytes(32).toString('hex'),binding=crypto.randomBytes(32).toString('hex');const url=google.authUrl(state);
 await db.OAuth.create({hash:p.tokenHash(state),browserHash:p.tokenHash(binding),admin:req.admin.id,expiresAt:new Date(Date.now()+600000)});res.cookie('cch_sales_oauth',binding,cookieOptions);return {url};
}));
router.post('/google/disconnect',safe(async req=>{confirm(req);const account=await db.Account.findOne({key:'google'}).lean();await getEngine().settings();await db.Settings.updateOne({key:'global'},{$set:{paused:true,policyConfirmed:false,...(account?.email?{mailboxEmail:account.email}:{})},$inc:{revision:1}});await db.Account.deleteOne({key:'google'});await getEngine().event('disconnected','Local Google credentials removed. Revoke the application in Google account settings as well.');return {disconnected:true};}));
router.post('/contacts',safe(async req=>{
 confirm(req);const b=req.body,c=await Company.findById(id(b.companyId)).lean();if(!c||c.status==='do-not-contact')throw p.error('Choose a non-excluded company.',409);
 const address=p.email(b.email),existing=await db.Contact.findOne({email:address}).lean();if(existing?.suppressedAt)throw p.error('Suppressed addresses cannot be re-enrolled. Respect the opt-out.',409);
 if(!['opt-in','requested-contact','existing-client'].includes(b.basis)||p.text(b.permissionEvidence,1000).length<12||p.text(b.verificationEvidence,1000).length<12||b.verifyConfirmed!==true)throw p.error('Provide separate permission and contact-verification evidence. Publicly listed is not permission.');
 if(existing&&String(existing.company)!==String(c._id))throw p.error('This address is already assigned to another company.',409);
 return db.Contact.findOneAndUpdate({email:address},{$set:{company:c._id,name:p.text(b.name,120),timezone:p.zone(b.timezone),permission:{basis:b.basis,evidence:p.text(b.permissionEvidence,1000),confirmedAt:new Date(),confirmedBy:req.admin.id},verification:{status:'confirmed',evidence:p.text(b.verificationEvidence,1000),checkedAt:new Date(),checkedBy:req.admin.id,method:'manual-owner-review'},createdBy:req.admin.id}},{upsert:true,returnDocument:'after',runValidators:true});
}));
router.post('/campaigns',safe(async req=>{
 const b=req.body,name=p.text(b.name,120),service=(await require('../services/salesWorkspace').services()).find(s=>s.slug===b.serviceSlug);if(!name||!service)throw p.error('Campaign name and a published service are required.');
 if(b.discoveryEnabled){require('../services/salesResearch').discoveryQuery({city:b.city,industry:b.industry,limit:Number(b.discoveryLimit)||5});}
 return db.Campaign.create({name,serviceSlug:service.slug,status:'draft',city:b.city,industry:b.industry,discoveryEnabled:b.discoveryEnabled===true,discoveryLimit:Number(b.discoveryLimit)||5,createdBy:req.admin.id});
}));
router.post('/campaigns/:id/state',safe(async req=>{confirm(req);if(!['active','paused','completed'].includes(req.body.status))throw p.error('Invalid campaign state.');const s=await getEngine().settings();if(req.body.status==='active'&&(s.paused||!s.policyConfirmed))throw p.error('Approve the global automation policy first.',409);const c=await db.Campaign.findByIdAndUpdate(id(req.params.id),{$set:{status:req.body.status,policyRevision:s.revision}},{returnDocument:'after'});if(!c)throw p.error('Campaign not found.',404);await getEngine().event('campaign-state',`Campaign ${c.name}: ${c.status}`);return c;}));
async function enrollmentPreview(req){
 const [campaign,contact]=await Promise.all([db.Campaign.findById(id(req.params.id)).lean(),db.Contact.findById(id(req.body.contactId)).lean()]);
 if(!campaign||!contact)throw p.error('Campaign/contact not found.',404);
 const company=await Company.findById(contact.company).lean(),why=p.eligible(contact,company);if(why)throw p.error(why,409);
 const service=(await require('../services/salesWorkspace').services()).find(x=>x.slug===campaign.serviceSlug);if(!service)throw p.error('Campaign service is no longer published.',409);
 const draft=req.body.draftId?await require('../models/SalesDraft').findById(id(req.body.draftId)).lean():null;
 if(req.body.draftId&&!draft)throw p.error('Draft no longer exists.',409);
 const firstMessage=require('../services/autopilot/intro').introSnapshot({company,service,draft,expectedRevision:req.body.draftRevision});
 return {campaign,contact,company,firstMessage};
}
router.post('/campaigns/:id/preview',safe(async req=>{const {firstMessage}=await enrollmentPreview(req);return firstMessage;}));
router.post('/campaigns/:id/enroll',safe(async req=>{
 confirm(req);const {campaign,contact,company,firstMessage}=await enrollmentPreview(req);
 if(req.body.previewFingerprint!==firstMessage.fingerprint)throw p.error('Preview the exact first email before enrolling. Content may have changed.',409);
 if(await db.Thread.findOne({company:company._id}).lean())throw p.error('A sales conversation already exists for this company. Use that thread instead.',409);
 return db.Thread.create({company:company._id,contact:contact._id,campaign:campaign._id,mode:'auto',stage:'enrolled',subject:firstMessage.subject,firstMessage:{...firstMessage,approvedBy:req.admin.id,approvedAt:new Date()}});
}));
router.get('/threads/:id',safe(async req=>{const thread=await db.Thread.findById(id(req.params.id)).select('-unsubHash -unsubCipher').populate('contact','email name timezone').lean();if(!thread)throw p.error('Conversation not found.',404);return {thread,messages:await db.Message.find({thread:thread._id}).sort({createdAt:1}).limit(201).lean()};}));
router.post('/threads/:id/takeover',safe(async req=>{confirm(req);const t=await db.Thread.findById(id(req.params.id)).lean();if(!t)throw p.error('Thread not found.',404);if(t.mode==='stopped')throw p.error('This conversation is stopped.',409);await getEngine().handoff(t,'Admin took over the conversation.');return {mode:'human'};}));
router.post('/threads/:id/auto',safe(async req=>{confirm(req);const t=await db.Thread.findById(id(req.params.id)).lean();if(!t)throw p.error('Thread not found.',404);return getEngine().resume(t);}));
router.post('/threads/:id/reconcile-booking',safe(async req=>{confirm(req);const t=await db.Thread.findById(id(req.params.id)).lean();if(!t)throw p.error('Thread not found.',404);return getEngine().reconcileBooking(t);}));
router.post('/threads/:id/reply',safe(async req=>{confirm(req);const t=await db.Thread.findById(id(req.params.id)).lean();if(!t||t.mode!=='human')throw p.error('Take over the thread before composing a human reply.',409);const body=p.text(req.body.text,6000);if(!body)throw p.error('Reply text is required.');const key=p.text(req.body.requestId,100);if(!/^[a-zA-Z0-9-]{16,100}$/.test(key))throw p.error('Request ID required.');return getEngine().queue(t,{key:`human:${t._id}:${key}`,purpose:'human-reply',body,reply:t.lastInboundId?{id:t.lastInboundId,messageId:t.lastInboundMessageId}:undefined,generation:'human-authored'});}));
router.post('/cycle',safe(async req=>{confirm(req);if(p.runtimeMode()!=='live')return {mode:p.runtimeMode(),note:'No live cycle was run. Use the isolated simulation to test the complete sequence.'};await getEngine().event('cycle-requested','Owner requested one approved worker cycle.');setImmediate(()=>getEngine().tick());return {queued:true,note:'Cycle requested; inspect Activity for completion and delivery receipts.'};}));
router.post('/simulate',safe(async req=>{confirm(req);return require('../services/autopilot/simulation').runSimulation();}));
router.post('/website/train',safe(async req=>{confirm(req);return require('../services/websiteLearning').trainCurrent(req.admin.id);}));
router.get('/website/training',safe(async()=>{const r=await db.Training.findOne({key:'website'}).select('-model').lean();return r||{trained:false,generativeWeightsTrained:false};}));
module.exports=router;
