'use strict';
// Read-only setup evaluation. Never imports the sales engine or starts a worker.
const path=require('node:path');
const {SCOPES}=require('./autopilot/google');
const vault=require('./autopilot/crypto');
const policy=require('./autopilot/policy');

const WEBSITE_INDEXES=[
 ['supportmessages','clientKey',true],['supportmessages','replyFor',true],
 ['leads','supportConversation',true],['ownernotifications','dedupeKey',true]
];
const SALES_INDEXES=[
 ['salesautomationthreads','company',false],['salesautomationmessages','key',false],
 ['salesautomationlocks','key',false],['salesautomationcontacts','email',false],
 ['salesautomationusages','key',false],['salesautomationaccounts','key',false],
 ['salesautomationsettings','key',false],['salesautomationoauths','hash',false]
];
function supplied(value){return typeof value==='string'&&!!value.trim();}
function genuine(value,min=1){
 const s=typeof value==='string'?value.trim():'';
 return s.length>=min&&!/(?:^|[\s/:@])(?:your[-_ ]|replace[-_ ]|changeme|change[-_ ]me|example(?:[. /]|$)|placeholder|<[^>]+>|xxx)/i.test(s)&&!/[<>]/.test(s)&&!/^(.)(?:\1){7,}$/.test(s);
}
function email(value){
 const s=String(value||'').trim();
 return /^[^\s<>@]+@[^\s<>@]+\.[A-Za-z]{2,63}$/.test(s)&&!/@(?:example\.(?:com|net|org)|[^@]*\.invalid)$/i.test(s)&&genuine(s);
}
function origin(value){
 try{const s=String(value||'');const u=new URL(s);return u.protocol==='https:'&&u.origin===s&&!u.username&&!u.password&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&!u.hostname.endsWith('.local')&&genuine(s)?u.origin:'';}catch{return '';}
}
function mongoConfigured(value){return /^mongodb(?:\+srv)?:\/\/\S+$/.test(String(value||''))&&genuine(value)&&!/[<>]|(?:username|password)@|your[-_]?(?:user|pass|cluster)|replace[-_]?/i.test(value);}
function nodeSupported(version){const [major,minor]=String(version).split('.').map(Number);return major===24||major===22&&minor>=16;}
function exactUniqueIndex(indexes,field,sparse=false){
 return Array.isArray(indexes)&&indexes.some(i=>i.unique===true&&Object.keys(i.key||{}).length===1&&i.key[field]===1&&!!i.sparse===sparse&&!i.partialFilterExpression);
}
function finish(report){
 report.configurationReady=!report.checks.some(c=>c.scope==='config'&&c.required&&c.status!=='pass');
 report.readyForSelectedTarget=report.databaseVerified===true&&!report.configOnly&&!report.checks.some(c=>c.required&&c.status!=='pass');
 report.requiredFailures=report.checks.filter(c=>c.required&&c.status==='fail').map(c=>c.id);
 report.exitCode=report.requiredFailures.length?1:0;
 return report;
}
function startupFailed(error,{target='sales',configOnly=false,stage='startup'}={}){
 // Only fixed descriptions and allowlisted categories leave this boundary.
 // Exception messages/stacks can contain credentials, URLs or private paths.
 const safeStage=['startup','backend.environment','frontend.environment','configuration','database.connect'].includes(stage)?stage:'startup';
 const dependency=['MODULE_NOT_FOUND','ERR_MODULE_NOT_FOUND','ERR_REQUIRE_ESM','ERR_DLOPEN_FAILED','ERR_INVALID_PACKAGE_CONFIG'].includes(error?.code);
 const packageName=safeStage==='database.connect'?'mongoose':'dotenv';
 const environmentFile=['EACCES','EPERM','EISDIR'].includes(error?.code)&&safeStage==='backend.environment';
 const missing=['MODULE_NOT_FOUND','ERR_MODULE_NOT_FOUND'].includes(error?.code);
 const errorCode=dependency?(missing?'DEPENDENCIES_MISSING':'DEPENDENCIES_UNAVAILABLE'):environmentFile?'ENV_FILE_UNREADABLE':'UNEXPECTED_READINESS_ERROR';
 const id=dependency?'dependency.'+packageName:environmentFile?'environment.backend_file':'readiness.startup';
 const detail=dependency
  ?'The backend '+packageName+' dependency is missing or cannot load. From the complete-project root run npm run setup (or npm ci --prefix backend for backend only). From backend/ or the API-only upload root run npm ci, then repeat this check.'
  :environmentFile
   ?'backend/.env could not be read. Ensure it is a readable file, not a directory, and that the current user can access it. Retain existing credentials; this checker does not change them.'
   :'Readiness inspection stopped at the reported stage. Run npm ci --prefix backend from the complete-project root (npm ci from backend/ or the API-only upload root), then retry. If it persists, share only this report and the Node/npm versions.';
 return finish({selectedTarget:target==='website'?'website':'sales',mode:'unverified',configOnly:!!configOnly,
  checks:[{id,status:'fail',required:true,scope:'config',detail}],
  readyForSelectedTarget:false,configurationReady:false,databaseVerified:false,liveProviderVerified:false,cronScheduledVerified:false,
  externalMessagesSent:0,calendarEventsCreated:0,errorCode,stage:safeStage,
  error:dependency?'Backend dependencies must be installed before this readiness check can complete.':environmentFile?'The backend environment file could not be read.':'Readiness inspection could not complete; see the failing check and stage.',
  note:'No provider action or database write was attempted. Configuration values, exception messages and stacks are not printed.'});
}
function configReport({env=process.env,nodeVersion=process.versions.node,target='sales',configOnly=false,frontendEnv={}}={}){
 if(!['website','sales'].includes(target))throw new Error('Target must be website or sales.');
 const mode=policy.runtimeMode(env),live=target==='sales'&&mode==='live',production=target==='website'||live;
 const report={selectedTarget:target,mode,configOnly:!!configOnly,checks:[],readyForSelectedTarget:false,configurationReady:false,databaseVerified:false,liveProviderVerified:false,cronScheduledVerified:false,externalMessagesSent:0,calendarEventsCreated:0,
  note:'This read-only report checks configuration and stored state. It does not contact Google, SMTP, WhatsApp, the frontend or the host scheduler; it is not a live delivery or deployment test.'};
 const add=(id,status,required,detail)=>report.checks.push({id,status,required,scope:'config',detail});
 const check=(id,ok,required,pass,fail)=>add(id,ok?'pass':required?'fail':'warn',required,ok?pass:fail);
 check('runtime.node',nodeSupported(nodeVersion),true,'Node 22.16+ within 22.x, or Node 24.x is selected.','Use Node 22.16+ within 22.x or Node 24.x.');
 check('runtime.production',env.NODE_ENV==='production',production,'NODE_ENV is production.',production?'Set NODE_ENV=production for the deployment target.':'A non-production environment is acceptable for simulation.');
 check('database.configuration',mongoConfigured(env.MONGO_URI),true,'MONGO_URI has a non-placeholder MongoDB URI shape; credentials have not been printed.','Set a valid non-placeholder MONGO_URI.');
 check('auth.jwt',genuine(env.JWT_SECRET,32),production,'JWT secret meets the local length and placeholder checks.','Set a unique non-placeholder JWT_SECRET of at least 32 characters.');
 check('auth.admin_password',genuine(env.ADMIN_PASSWORD,12),production,'Admin password meets the local length and placeholder checks.','Set a unique non-placeholder ADMIN_PASSWORD of at least 12 characters.');
 check('auth.admin_email',email(env.ADMIN_EMAIL),production,'Admin email has a non-placeholder address format.','Set a valid non-placeholder ADMIN_EMAIL.');
 const frontend=origin(env.FRONTEND_URL),site=origin(env.SITE_URL),api=origin(env.API_PUBLIC_URL);
 const clients=String(env.CLIENT_URL||'').split(',').map(x=>x.trim()).filter(Boolean);
 check('origins.frontend',!!frontend,production,'FRONTEND_URL is an exact public HTTPS origin.','FRONTEND_URL must be a public HTTPS origin without path, query, credentials or trailing slash.');
 check('origins.site',!!site,production,'SITE_URL is an exact public HTTPS origin.','SITE_URL must be a public HTTPS origin without path or trailing slash.');
 check('origins.api',!!api,production,'API_PUBLIC_URL is an exact public HTTPS origin.','API_PUBLIC_URL must be a public HTTPS origin, without /api or trailing slash.');
 check('origins.cors',clients.length>0&&clients.every(x=>!!origin(x))&&!!frontend&&clients.includes(frontend)&&!!site&&clients.includes(site),production,'CLIENT_URL lists exact HTTPS origins including the frontend and canonical site.','CLIENT_URL must list exact HTTPS origins including FRONTEND_URL and SITE_URL; separate multiple origins with commas.');
 const publicApi=env.NEXT_PUBLIC_API_URL??frontendEnv.NEXT_PUBLIC_API_URL,publicSite=env.NEXT_PUBLIC_SITE_URL??frontendEnv.NEXT_PUBLIC_SITE_URL;
 if(publicApi||publicSite){
  check('origins.frontend_build',publicApi===api+'/api'&&publicSite===site,production,'Available frontend build variables match the backend API and site origins.','Available NEXT_PUBLIC_API_URL must equal API_PUBLIC_URL + /api and NEXT_PUBLIC_SITE_URL must equal SITE_URL. Rebuild after changing frontend variables.');
 }else add('origins.frontend_build','warn',false,'Frontend build variables were not available here. Verify NEXT_PUBLIC_API_URL and NEXT_PUBLIC_SITE_URL in the separate frontend deployment before release.');
 const cloudKeys=['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'],cloudCount=cloudKeys.filter(k=>genuine(env[k])).length;
 const local=env.ALLOW_LOCAL_UPLOADS==='true'&&supplied(env.UPLOAD_DIR)&&path.isAbsolute(env.UPLOAD_DIR);
 check('media.storage',cloudCount===3||cloudCount===0&&local,production,'Media has complete Cloudinary configuration or an explicit absolute local upload directory.','Configure all three Cloudinary credentials, or set ALLOW_LOCAL_UPLOADS=true and an absolute persistent UPLOAD_DIR; partial Cloudinary configuration is invalid.');
 if(local&&cloudCount!==3)add('media.persistence','warn',false,'A local upload path is configured. Its persistence across host deployments and backups cannot be verified by this command.');
 for(const name of ['CCH_BACKGROUND_WORKER','OWNER_NOTIFY_WORKER','EMAIL_OUTBOX_WORKER'])check('worker.'+name,['cron','in-process'].includes(env[name]),production,name+' is explicitly configured.',name+' must be cron or in-process; cron additionally requires a host schedule.');
 if(['CCH_BACKGROUND_WORKER','OWNER_NOTIFY_WORKER','EMAIL_OUTBOX_WORKER','CCH_AUTOPILOT_WORKER'].some(k=>env[k]==='cron'))add('worker.cron_schedule','warn',false,'Cron mode is selected. An environment flag cannot prove an external schedule exists; configure and inspect the bounded jobs:once schedule on the host.');
 check('assistant.grounding',env.SUPPORT_WEBSITE_ONLY==='true',production,'Website-only published-content grounding is explicitly enabled.','Set SUPPORT_WEBSITE_ONLY=true for this website assistant release.');
 const provider=env.SUPPORT_AI_PROVIDER||'knowledge';
 check('assistant.provider',['knowledge','ollama','groq'].includes(provider),production,provider==='knowledge'?'Knowledge-only answers work without a generative-model API key.':provider==='groq'?'Groq is selected for published-website multilingual generation; provider access is not tested here.':'Ollama is selected for approved source selection; model availability is not tested here.','Use SUPPORT_AI_PROVIDER=knowledge, groq or ollama with strict website grounding.');
 if(provider==='groq'){
  check('assistant.groq_key',genuine(env.GROQ_API_KEY,12),production,'A non-placeholder Groq key is configured server-side; its value was not printed.','Set GROQ_API_KEY in the backend environment. Never add it to frontend public variables.');
  check('assistant.multilingual',env.SUPPORT_MULTILINGUAL==='true',production,'General multilingual conversation routing is enabled.','Set SUPPORT_MULTILINGUAL=true for this multilingual Groq release.');
  check('assistant.reply_language',env.SUPPORT_REPLY_LANGUAGE==='auto',false,'Replies follow the customer language.','SUPPORT_REPLY_LANGUAGE is not auto; review the intended reply language before launch.');
  add('assistant.model_reachability','warn',false,'Groq key validity, access to GROQ_MODEL and inference quality need a separate ai:diagnose check; no model request was sent.');
 }
 if(provider==='ollama')add('assistant.model_reachability','warn',false,'Ollama installation, reachability and inference quality need a separate ai:diagnose check; no model request was sent.');
 const blocked=env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='true';
 check('notifications.flag',['true','false'].includes(env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS),production,'Outbound notification state is explicit.','Set CCH_DISABLE_OUTBOUND_NOTIFICATIONS explicitly to true or false.');
 if(blocked)add('notifications.delivery','warn',false,'Outbound email/WhatsApp delivery is disabled. Chat and lead storage can operate, but no real notification delivery is ready.');
 else {
  const from=String(env.EMAIL_FROM||'').trim().match(/<([^<>]+)>$/)?.[1]||env.EMAIL_FROM;
  const smtp=genuine(env.SMTP_HOST)&&genuine(env.SMTP_USER)&&genuine(env.SMTP_PASS)&&Number.isInteger(Number(env.SMTP_PORT||587))&&Number(env.SMTP_PORT||587)>0&&Number(env.SMTP_PORT||587)<=65535&&['true','false'].includes(env.SMTP_SECURE);
  check('notifications.email',email(from)&&(genuine(env.RESEND_API_KEY)||smtp),production,'A sender and SMTP/Resend configuration are present; no email was sent.','Enabled email delivery requires a non-placeholder EMAIL_FROM and either RESEND_API_KEY or complete SMTP credentials/port/secure mode.');
  check('notifications.recipient',email(env.CHAT_NOTIFY_EMAIL||'coffeecodehub@gmail.com'),production,'Chat notification recipient format is valid.','CHAT_NOTIFY_EMAIL must be one valid address.');
  add('notifications.live_receipt','warn',false,'Actual SMTP/Resend/WhatsApp delivery and recipient receipt remain unverified. Chat first-message notices use email only.');
 }
 if(target==='sales'){
  check('sales.mode',['simulation','live'].includes(mode),true,'Sales runtime mode is explicitly '+mode+'.','Set CCH_AUTOPILOT_MODE=simulation for safe setup or live for an authorized live deployment.');
  if(mode==='simulation'){
   check('sales.simulation_locks',env.CCH_AUTOPILOT_ALLOW_SEND==='false'&&blocked,true,'Simulation has explicit send and outbound notification locks.','Simulation requires CCH_AUTOPILOT_ALLOW_SEND=false and CCH_DISABLE_OUTBOUND_NOTIFICATIONS=true.');
   check('sales.simulation_worker',env.CCH_AUTOPILOT_WORKER==='off',true,'The live sales worker is off during simulation.','Set CCH_AUTOPILOT_WORKER=off for simulation; use sales:simulate for the isolated simulated flow.');
   add('sales.google','pass',false,'Google credentials and account connection are not required for simulation.');
  }else if(mode==='live'){
   check('sales.transport',env.CCH_AUTOPILOT_ALLOW_SEND==='true'&&env.CCH_DISABLE_OUTBOUND_NOTIFICATIONS==='false',true,'Live transport flags are explicit; this checker still makes no provider call.','Live operation requires CCH_AUTOPILOT_ALLOW_SEND=true and CCH_DISABLE_OUTBOUND_NOTIFICATIONS=false after owner authorization.');
   check('sales.worker',['cron','in-process'].includes(env.CCH_AUTOPILOT_WORKER),true,'A live sales worker mode is configured.','Set CCH_AUTOPILOT_WORKER=cron with a host schedule, or in-process on a persistent server.');
   check('sales.vault',/^[a-f0-9]{64}$/i.test(env.CCH_AUTOPILOT_ENCRYPTION_KEY||'')&&genuine(env.CCH_AUTOPILOT_ENCRYPTION_KEY,64),true,'A 64-character hexadecimal vault key is configured.','Set a stable random 64-character hexadecimal CCH_AUTOPILOT_ENCRYPTION_KEY.');
   check('sales.oauth_client',genuine(env.CCH_GOOGLE_CLIENT_ID)&&genuine(env.CCH_GOOGLE_CLIENT_SECRET),true,'Non-placeholder OAuth client configuration is present.','Set CCH_GOOGLE_CLIENT_ID and CCH_GOOGLE_CLIENT_SECRET from the owner-approved Google app.');
   check('sales.api_origin',!!origin(env.CCH_PUBLIC_API_URL)&&env.CCH_PUBLIC_API_URL===api,true,'Sales opt-out origin matches API_PUBLIC_URL.','CCH_PUBLIC_API_URL must exactly match the public HTTPS API_PUBLIC_URL origin, without /api.');
   check('sales.oauth_callback',!!api&&env.CCH_GOOGLE_REDIRECT_URI===api+'/api/sales-agent/oauth/callback',true,'OAuth callback uses the exact HTTPS API origin and callback path.','CCH_GOOGLE_REDIRECT_URI must equal API_PUBLIC_URL + /api/sales-agent/oauth/callback, with no query or fragment.');
  }
 }
 return finish(report);
}

async function inspectDatabase(db,report,{env=process.env}={}){
 const add=(id,ok,required,pass,fail)=>report.checks.push({id,status:ok?'pass':required?'fail':'warn',required,scope:'database',detail:ok?pass:fail});
 await db.command({ping:1});
 report.databaseVerified=true;
 add('database.connection',true,true,'Database responded to a read-only ping.','');
 const expected=report.selectedTarget==='sales'&&report.mode==='live'?[...WEBSITE_INDEXES,...SALES_INDEXES]:WEBSITE_INDEXES;
 const grouped=new Map();for(const [collection] of expected)if(!grouped.has(collection))grouped.set(collection,null);
 await Promise.all([...grouped.keys()].map(async name=>{try{grouped.set(name,await db.collection(name).indexes());}catch{grouped.set(name,[]);}}));
 for(const [collection,field,sparse]of expected){
  const required=report.selectedTarget==='website'||report.mode==='live';
  add('index.'+collection+'.'+field,exactUniqueIndex(grouped.get(collection),field,sparse),required,
   'Required unique index has the exact field, direction and sparse setting.',
   'Required unique index is missing or has a different definition. Start the application once to initialize indexes, then rerun this read-only check; it will not create or repair indexes.');
 }
 if(report.selectedTarget==='sales'&&report.mode==='live'){
  const account=await db.collection('salesautomationaccounts').findOne({key:'google'},{projection:{email:1,tokens:1,scopes:1}});
  const settings=await db.collection('salesautomationsettings').findOne({key:'global'});
  const campaigns=await db.collection('salesautomationcampaigns').find({status:'active'},{projection:{policyRevision:1}}).limit(100).toArray();
  let decryptable=false;
  try{const secret=vault.open(account?.tokens,env);decryptable=typeof secret?.refreshToken==='string'&&!!secret.refreshToken.trim();}catch{}
  add('sales.google_account',!!account&&email(account.email),true,'A stored Google account is present.','Connect the dedicated Google account from AI Sales; no account or mailbox identity is printed here.');
  add('sales.google_vault',decryptable,true,'The local token vault decrypts and contains a refresh token. Google validity remains unverified.','The stored Google token vault is absent or cannot be decrypted with the configured key. Reconnect using the intended stable key.');
  add('sales.google_scopes',Array.isArray(account?.scopes)&&SCOPES.every(s=>account.scopes.includes(s)),true,'Stored scopes include the required Gmail and Calendar permissions.','The stored Google scope record is incomplete; reconnect with the required permissions.');
  const identity=!!account?.email&&String(settings?.mailboxEmail||'').toLowerCase()===account.email.toLowerCase();
  add('sales.mailbox_identity',identity,true,'The approved policy mailbox matches the stored Google account.','Policy mailbox identity is missing or does not match the connected Google account. Review and reapprove in AI Sales.');
  let validPolicy=false;try{if(settings){policy.validateSettings(settings,settings);validPolicy=true;}}catch{}
  const policyReady=validPolicy&&settings?.paused===false&&settings?.policyConfirmed===true&&!!settings?.approvedAt&&genuine(settings?.senderName)&&genuine(settings?.postalAddress,12)&&!!origin(String(settings?.websiteUrl||'').replace(/\/$/,''));
  add('sales.policy',policyReady,true,'A stored active policy with sender details and an approval timestamp is present.','Configure real sender details and explicitly approve the policy in AI Sales. A paused or unapproved policy is correctly unable to send.');
  add('sales.campaign',campaigns.some(c=>c.policyRevision===settings?.revision),true,'At least one active campaign uses the current policy revision.','No active campaign has the current approved policy revision; create/review and activate the intended campaign in the admin.');
 }
 const training=await db.collection('websiteretrievaltrainings').findOne({key:'website'},{projection:{trainedAt:1,fingerprint:1}});
 add('assistant.training_record',!!training,false,'A stored website retrieval training record exists; this is not proof of generative-model training or answer quality.','No stored website training record was found. Bundled public retrieval still works; sync/train approved website content in Website AI when ready.');
 return finish(report);
}
function databaseSkipped(report){
 report.checks.push({id:'database.unverified',status:'warn',required:true,scope:'database',detail:'--config-only skips the database, stored Google account and deduplication index checks. Configuration can pass while readyForSelectedTarget remains false.'});
 return finish(report);
}
function databaseFailed(report,{error}={}){
 report.databaseVerified=false;
 const missingConfig=report.checks.some(c=>c.id==='database.configuration'&&c.status==='fail');
 const auth=error?.code===18||error?.codeName==='AuthenticationFailed';
 const permission=error?.code===13||error?.codeName==='Unauthorized';
 report.errorCode=missingConfig?'DATABASE_NOT_CONFIGURED':auth?'DATABASE_AUTHENTICATION_FAILED':permission?'DATABASE_PERMISSION_DENIED':'DATABASE_UNAVAILABLE';
 const detail=missingConfig
  ?'No database connection was attempted because MONGO_URI is missing or invalid. Retain/copy your existing backend/.env or configure MONGO_URI in the host environment, then rerun.'
  :auth?'MongoDB authentication failed. Check the database username/password and authentication settings privately; no connection URI is printed.'
  :permission?'MongoDB did not allow the required read-only inspection. Check permissions for reading collections and their indexes.'
  :'Database inspection failed or timed out. Check that MongoDB is running/reachable, and inspect its network allowlist, URI, credentials and read permissions. No raw error or connection URI is printed.';
 report.checks.push({id:'database.connection',status:'fail',required:true,scope:'database',detail});
 return finish(report);
}
module.exports={configReport,inspectDatabase,databaseSkipped,databaseFailed,startupFailed,finish,exactUniqueIndex,nodeSupported,origin,WEBSITE_INDEXES,SALES_INDEXES};
