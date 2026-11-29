'use strict';
const crypto=require('node:crypto');
const {error}=require('./policy');
function key(env=process.env){const s=env.CCH_AUTOPILOT_ENCRYPTION_KEY||'';if(!/^[a-f0-9]{64}$/i.test(s))throw error('CCH_AUTOPILOT_ENCRYPTION_KEY must be 64 random hex characters on the backend.',409);return Buffer.from(s,'hex');}
function seal(value,env=process.env){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(env),iv);c.setAAD(Buffer.from('cch-sales-v3'));const b=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return [iv,c.getAuthTag(),b].map(x=>x.toString('base64url')).join('.');}
function open(value,env=process.env){const [iv,tag,data]=String(value||'').split('.').map(x=>Buffer.from(x,'base64url'));const c=crypto.createDecipheriv('aes-256-gcm',key(env),iv);c.setAAD(Buffer.from('cch-sales-v3'));c.setAuthTag(tag);return JSON.parse(Buffer.concat([c.update(data),c.final()]).toString('utf8'));}
module.exports={key,seal,open};
