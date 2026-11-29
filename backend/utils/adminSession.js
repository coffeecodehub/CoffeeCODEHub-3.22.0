'use strict';
const crypto=require('node:crypto');
function stamp(admin,secret=process.env.JWT_SECRET){return crypto.createHmac('sha256',String(secret||'')).update(String(admin._id)+'|'+String(admin.passwordHash||'')+'|'+String(admin.role||'')).digest('hex');}
function matches(admin,value,secret){const actual=stamp(admin,secret);return typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)&&crypto.timingSafeEqual(Buffer.from(actual),Buffer.from(value));}
module.exports={stamp,matches};
