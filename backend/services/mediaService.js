const {v2:cloudinary}=require('cloudinary');
const fs=require('node:fs');
const crypto=require('node:crypto');
const path=require('node:path');
const sharp=require('sharp');
const {mediaConfig}=require('./mediaConfig');
function cloudSetup(){cloudinary.config({cloud_name:process.env.CLOUDINARY_CLOUD_NAME,api_key:process.env.CLOUDINARY_API_KEY,api_secret:process.env.CLOUDINARY_API_SECRET,secure:true});}
async function normalizeImage(file){
 if(!file?.buffer?.length)throw new Error('The selected image is empty.');
 if(file.buffer.length>15*1024*1024)throw new Error('Choose an image smaller than 15 MB.');
 try{
  const buffer=await sharp(file.buffer,{failOn:'error',limitInputPixels:40_000_000}).rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:88,effort:4}).toBuffer();
  return {buffer,contentType:'image/webp'};
 }catch(e){const err=new Error('This image could not be decoded. Export it as JPG, PNG or WebP, then try again. HEIC support depends on the server image library.');err.status=422;throw err;}
}
function uploadCloud(buffer,folder,type){
 cloudSetup();return new Promise((resolve,reject)=>{
  const stream=cloudinary.uploader.upload_stream({folder,resource_type:type,timeout:60000,...(type==='image'?{format:'webp'}:{})},(error,result)=>error?reject(error):resolve(result));
  stream.on('error',reject);stream.end(buffer);
 });
}
async function saveLocal(buffer,extension,config){
 await fs.promises.mkdir(config.uploadDir,{recursive:true});
 const filename=`${Date.now()}-${crypto.randomBytes(12).toString('hex')}.${extension}`;
 await fs.promises.writeFile(path.join(config.uploadDir,filename),buffer,{flag:'wx'});
 const base=(process.env.API_PUBLIC_URL||process.env.RENDER_EXTERNAL_URL||`http://localhost:${process.env.PORT||5000}`).replace(/\/+$/,'').replace(/\/api$/,'');
 return {secure_url:`${base}/uploads/${filename}`,public_id:`local/${filename}`,storage:'local'};
}
async function store(buffer,folder,type,extension){
 const config=mediaConfig();
 if(config.hasCloudinary){try{return {...await uploadCloud(buffer,folder,type),storage:'cloudinary'};}catch(e){
  if(config.production||!config.allowLocal){const error=new Error('Cloud storage rejected the upload. Verify the Cloudinary account credentials and quota in the backend environment.');error.status=503;throw error;}
  console.warn('Cloudinary unavailable; using explicitly permitted development storage:',e.message);
 }}
 if(!config.allowLocal){const e=new Error('Upload storage is not configured. Set valid Cloudinary credentials, or explicitly configure ALLOW_LOCAL_UPLOADS=true with a persistent UPLOAD_DIR.');e.status=503;throw e;}
 return saveLocal(buffer,extension,config);
}
async function uploadBuffer(file,folder='coffeecodehub'){const {buffer}=await normalizeImage(file);return store(buffer,folder,'image','webp');}
function videoExtension(buffer){
 if(buffer?.length>=12&&buffer.toString('ascii',4,8)==='ftyp')return 'mp4';
 if(buffer?.length>=4&&buffer.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])))return 'webm';
 throw new Error('Select a real MP4 or WebM file; changing a filename extension does not convert a video.');
}
async function uploadVideo(file,folder='coffeecodehub/videos'){
 if(!file?.buffer?.length)throw new Error('Select a video file.');
 if(file.buffer.length>50*1024*1024)throw new Error('Video limit is 50 MB. Compress the video before uploading.');
 const extension=videoExtension(file.buffer);return store(file.buffer,folder,'video',extension);
}
async function deleteMedia(publicId){
 if(!publicId)return;
 if(String(publicId).startsWith('local/')){
  const filename=String(publicId).slice(6);if(!/^[A-Za-z0-9_.-]+$/.test(filename)||filename.includes('..'))throw new Error('Invalid local image reference.');
  await fs.promises.unlink(path.join(mediaConfig().uploadDir,filename)).catch(e=>{if(e.code!=='ENOENT')throw e;});
 }else if(mediaConfig().hasCloudinary){cloudSetup();await cloudinary.uploader.destroy(publicId,{resource_type:'image',invalidate:true});}
}
module.exports={uploadBuffer,uploadVideo,deleteMedia,normalizeImage,videoExtension};
