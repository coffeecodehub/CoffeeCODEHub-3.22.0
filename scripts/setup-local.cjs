#!/usr/bin/env node
'use strict';
// Safe local-only configuration. No installation, network request, DB write or sending.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),readline=require('node:readline/promises');
const root=path.resolve(__dirname,'..');
function parse(raw){const out={};for(const line of raw.split(/\r?\n/)){const m=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);if(m)out[m[1]]=m[2].trim().replace(/^(["'])(.*)\1$/,'$2');}return out;}
function edit(raw,values){const used=new Set(),lines=[];for(const line of raw.split(/\r?\n/)){const m=line.match(/^\s*([A-Z0-9_]+)\s*=/);if(m&&Object.hasOwn(values,m[1])){if(!used.has(m[1]))lines.push(m[1]+'='+values[m[1]]);used.add(m[1]);}else lines.push(line);}for(const [k,v]of Object.entries(values))if(!used.has(k))lines.push(k+'='+v);return lines.join('\n').trim()+'\n';}
function localValues(current){if(current.NODE_ENV==='production')throw new Error('Refusing to alter a production environment. Use a separate local folder.');if(current.MONGO_URI&&!/^mongodb:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?\//.test(current.MONGO_URI))throw new Error('Existing database is not a recognised local MongoDB URI. No file changed.');
 const values={NODE_ENV:'development',PORT:'5000',CLIENT_URL:'http://localhost:3000',FRONTEND_URL:'http://localhost:3000',SITE_URL:'http://localhost:3000',API_PUBLIC_URL:'http://localhost:5000',SEED_DEFAULTS:'false',ADMIN_SYNC_PASSWORD:'false',ALLOW_LOCAL_UPLOADS:'true',SUPPORT_WEBSITE_ONLY:'true',SUPPORT_AI_PROVIDER:'knowledge',SUPPORT_REPLY_LANGUAGE:'en',ASSISTANT_AI_ENABLED:'false',CCH_RESEARCH_ENABLED:'true',CCH_SALES_ENABLED:'false',CCH_AUTOPILOT_MODE:'simulation',CCH_AUTOPILOT_ALLOW_SEND:'false',CCH_AUTOPILOT_WORKER:'off',CCH_DISABLE_OUTBOUND_NOTIFICATIONS:'true',OWNER_NOTIFY_WORKER:'cron',EMAIL_OUTBOX_WORKER:'cron'};
 if(!current.MONGO_URI)values.MONGO_URI='mongodb://127.0.0.1:27017/coffeecodehub_ai_sales_test';
 if(!current.JWT_SECRET||current.JWT_SECRET.length<32||/replace-with|YOUR_GENERATED/i.test(current.JWT_SECRET))values.JWT_SECRET=crypto.randomBytes(48).toString('hex');
 if(!current.ADMIN_EMAIL)values.ADMIN_EMAIL='admin@example.com';
 if(!current.ADMIN_PASSWORD||current.ADMIN_PASSWORD.length<12||/replace-with|YOUR_UNIQUE/i.test(current.ADMIN_PASSWORD))values.ADMIN_PASSWORD=crypto.randomBytes(24).toString('base64url');
 if(!current.CCH_AUTOPILOT_ENCRYPTION_KEY)values.CCH_AUTOPILOT_ENCRYPTION_KEY=crypto.randomBytes(32).toString('hex');
 return values;
}
async function main(){const file=path.join(root,'backend/.env'),exists=fs.existsSync(file);const raw=exists?fs.readFileSync(file,'utf8'):fs.readFileSync(path.join(root,'backend/.env.example'),'utf8');const current=parse(raw);if(!exists)delete current.MONGO_URI;const values=localValues(current);
 console.log('Local setup only: preserves existing valid credentials/database; locks all outbound messages and bookings.');console.log('This does not fix an existing database admin password. Old sessions need a fresh login after this release.');
 if(!process.argv.includes('--yes')){const rl=readline.createInterface({input:process.stdin,output:process.stdout});const reply=await rl.question('Type LOCAL to save safe local settings (anything else cancels): ');rl.close();if(reply!=='LOCAL'){console.log('Cancelled; nothing changed.');return;}}
 if(exists){const backup=file+'.backup-'+new Date().toISOString().replace(/[:.]/g,'-');fs.copyFileSync(file,backup);fs.chmodSync(backup,0o600);console.log('Private backend .env backup created locally. Do not upload it.');}
 fs.writeFileSync(file,edit(raw,values),{mode:0o600});fs.chmodSync(file,0o600);
 const front=path.join(root,'frontend/.env.local');if(!fs.existsSync(front))fs.writeFileSync(front,'NEXT_PUBLIC_API_URL=http://localhost:5000/api\nNEXT_PUBLIC_SITE_URL=http://localhost:3000\nAPI_INTERNAL_URL=http://localhost:5000/api\nREVALIDATE_SECRET=\n',{mode:0o600});
 console.log('Saved backend/.env; created frontend/.env.local only if absent.');console.log('Open backend/.env privately for ADMIN_EMAIL / ADMIN_PASSWORD. No secret was printed.');console.log('Next: npm run setup ; npm run test:completion ; npm run sales:simulate');console.log('Then use separate terminals: npm run dev:backend and npm run dev:frontend');
}
module.exports={parse,edit,localValues};if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
