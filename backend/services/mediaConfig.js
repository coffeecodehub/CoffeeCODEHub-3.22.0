const path=require('node:path');
function real(value){const s=String(value||'').trim();return !!s&&!/^(?:your[-_ ]|replace[-_ ]|example|<|xxx|changeme)/i.test(s);}
function mediaConfig(env=process.env){
 const cloudKeys=['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET'];
 const configured=cloudKeys.filter(key=>real(env[key]));
 const hasCloudinary=configured.length===cloudKeys.length;
 const partialCloudinary=configured.length>0&&!hasCloudinary;
 const production=env.NODE_ENV==='production';
 // Production filesystem storage requires an explicit persistent directory, not a hidden fallback.
 const allowLocal=production?env.ALLOW_LOCAL_UPLOADS==='true'&&!!env.UPLOAD_DIR:env.ALLOW_LOCAL_UPLOADS!=='false';
 const uploadDir=path.resolve(env.UPLOAD_DIR||path.join(__dirname,'..','uploads'));
 return {hasCloudinary,partialCloudinary,allowLocal,production,uploadDir,provider:hasCloudinary?'cloudinary':allowLocal?'local':'unconfigured'};
}
module.exports={mediaConfig,real};
