const crypto=require('node:crypto');
const hashToken=token=>crypto.createHash('sha256').update(String(token||'')).digest('hex');
function createAccess(){const token=crypto.randomBytes(32).toString('hex');return {token,hash:hashToken(token),expiresAt:new Date(Date.now()+90*24*60*60*1000)};}
// A reminder can reproduce this private link without storing the original token
// or interrupting an applicant who is already taking the quiz. Recovery changes
// the stored hash, invalidating both the original and the reminder link.
function assessmentEmailToken(app, secret=process.env.JWT_SECRET) {
 if(!secret || !app?._id || !/^[a-f0-9]{64}$/i.test(app.accessTokenHash||''))return '';
 return crypto.createHmac('sha256',secret)
  .update(`assessment-reminder:v1:${app._id}:${app.accessTokenHash}`).digest('hex');
}
function verifyAccess(app,token){
 if(!app||!/^[a-f0-9]{64}$/i.test(token||'')||!/^[a-f0-9]{64}$/i.test(app.accessTokenHash||''))return false;
 if(app.accessTokenExpiresAt&&new Date(app.accessTokenExpiresAt).getTime()<=Date.now())return false;
 if(crypto.timingSafeEqual(Buffer.from(app.accessTokenHash,'hex'),Buffer.from(hashToken(token),'hex')))return true;
 const reminder=assessmentEmailToken(app);
 return !!reminder && crypto.timingSafeEqual(Buffer.from(reminder,'hex'),Buffer.from(token,'hex'));
}
function portalUrl(id,token){const base=(process.env.FRONTEND_URL||process.env.CLIENT_URL?.split(',')[0]||process.env.SITE_URL||'http://localhost:3000').trim().replace(/\/+$/,'');const u=new URL(`/application/${encodeURIComponent(id)}`,base);u.hash=`token=${encodeURIComponent(token)}`;return u.href;}
module.exports={hashToken,createAccess,verifyAccess,assessmentEmailToken,portalUrl};
