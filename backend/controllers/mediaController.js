const {uploadBuffer,uploadVideo}=require('../services/mediaService');
const {mediaConfig}=require('../services/mediaConfig');
const folderOf=req=>String(req.body?.folder||'coffeecodehub').replace(/[^a-zA-Z0-9/_-]/g,'').slice(0,120)||'coffeecodehub';
function uploader(video=false){return async(req,res)=>{
 try{
  if(!req.file)return res.status(400).json({success:false,message:`Please choose ${video?'a video':'an image'} first.`});
  const result=await (video?uploadVideo:uploadBuffer)(req.file,folderOf(req));
  return res.status(201).json({success:true,url:result.secure_url,publicId:result.public_id,storage:result.storage,format:video?'video':'webp',warning:result.storage==='local'&&process.env.NODE_ENV!=='production'?'Saved to this development backend. Use permanent storage before deploying.':''});
 }catch(e){console.error('Media upload:',e.message);return res.status(e.status||400).json({success:false,message:e.message||'Upload failed.'});}
};}
exports.upload=uploader();exports.video=uploader(true);
exports.status=(req,res)=>{const c=mediaConfig();res.json({success:true,data:{provider:c.provider,configured:c.provider!=='unconfigured',partialCloudinary:c.partialCloudinary,localEnabled:c.allowLocal,production:c.production,imageMaxMB:15,videoMaxMB:50,message:c.hasCloudinary?'Cloudinary credentials are present. A successful upload is still required to verify them.':c.allowLocal?c.production?'Using the explicitly configured persistent upload directory.':'Development uploads are stored in backend/uploads.':'Set Cloudinary credentials or configure persistent local storage.'}});};
