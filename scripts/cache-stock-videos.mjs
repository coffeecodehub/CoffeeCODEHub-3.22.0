/** Cache the curated, licensed stock clips on your own host. Node >=22; no npm dependencies.
 * The website streams the exact publisher URLs until a verified cache is available.
 * Run once before deploying: npm run media:download
 * Options: --check (offline), --list (source list), --only=web,mobile, --compact (requires ffmpeg).
 * Never downloads arbitrary user-supplied URLs or records failed files as cached.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash,randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {STOCK_MEDIA} from '../frontend/src/lib/stock-media.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const target=path.join(root,'frontend/public/media/stock');
const limit=250*1024*1024;
export function isMp4Header(bytes){return bytes?.length>=12&&Buffer.from(bytes).subarray(4,8).toString('ascii')==='ftyp';}
export function allowedSource(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='videos.pexels.com'&&/^\/video-files\/\d+\/[^/]+\.mp4$/.test(u.pathname);}catch{return false;}}
async function inspect(file){
 const stat=await fs.stat(file);if(stat.size<1024||stat.size>limit)throw new Error('Unexpected video size');
 const handle=await fs.open(file,'r');const bytes=Buffer.alloc(32);try{await handle.read(bytes,0,32,0);}finally{await handle.close();}
 if(!isMp4Header(bytes))throw new Error('Not an MP4 container');
 const hash=createHash('sha256');const handle2=await fs.open(file,'r');try{for await(const chunk of handle2.createReadStream())hash.update(chunk);}finally{await handle2.close();}
 return {bytes:stat.size,sha256:hash.digest('hex')};
}
async function fetchFile(url,destination){
 if(!allowedSource(url))throw new Error('Source is not an approved publisher MP4 URL');
 const temp=destination+'.'+randomBytes(5).toString('hex')+'.part';let handle;
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(180000),redirect:'error',headers:{'User-Agent':'CoffeeCODEHub-MediaCache/3.9','Accept':'video/mp4,application/octet-stream;q=0.9'}});
  if(!response.ok)throw new Error(`Publisher returned HTTP ${response.status}`);
  const length=Number(response.headers.get('content-length')||0);if(length>limit)throw new Error('Publisher file exceeds 250 MB limit');
  const type=response.headers.get('content-type')||'';if(type.includes('text/')||type.includes('json'))throw new Error(`Unexpected response type ${type}`);
  if(!response.body)throw new Error('Empty response body');
  handle=await fs.open(temp,'wx');let size=0;
  for await(const data of response.body){size+=data.byteLength;if(size>limit)throw new Error('Download exceeds 250 MB limit');await handle.write(data);}
  await handle.close();handle=null;
  const info=await inspect(temp);
  await fs.rm(destination,{force:true});await fs.rename(temp,destination);return info;
 }finally{if(handle)await handle.close();await fs.rm(temp,{force:true});}
}
async function compact(file){
 const output=file+'.compact.mp4';
 try{
  await new Promise((resolve,reject)=>{
   const proc=spawn('ffmpeg',['-y','-i',file,'-t','14','-an','-vf','scale=w=1280:h=720:force_original_aspect_ratio=decrease:force_divisible_by=2','-r','24','-c:v','libx264','-preset','fast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['ignore','ignore','pipe'],timeout:180000});
   let errors='';proc.stderr.on('data',c=>{errors=(errors+c.toString()).slice(-1500);});proc.on('error',reject);proc.on('close',code=>code===0?resolve():reject(new Error(`ffmpeg failed (${code}): ${errors}`)));
  });
  await inspect(output);await fs.rm(file);await fs.rename(output,file);
 }finally{await fs.rm(output,{force:true});}
}
async function writeManifest(assets){
 const destination=path.join(target,'manifest.json'),temp=destination+'.tmp';
 await fs.writeFile(temp,JSON.stringify({version:1,updatedAt:new Date().toISOString(),assets},null,2)+'\n');await fs.rename(temp,destination);
}
export async function main(args=process.argv.slice(2)){
 const only=args.find(x=>x.startsWith('--only='))?.slice(7).split(',').filter(Boolean);
 if(only?.some(key=>!STOCK_MEDIA[key]))throw new Error('Unknown --only key; run with --list');
 const selection=Object.values(STOCK_MEDIA).filter(x=>!only||only.includes(x.key));
 if(args.includes('--list')){for(const a of selection)console.log(`${a.key}: ${a.title}\n  ${a.sourceUrl}\n  ${a.remoteUrl}`);return;}
 await fs.mkdir(target,{recursive:true});
 const manifest={};let failures=0;
 // Reconstruct cache manifest from verified bytes, never trust a stale manifest.
 for(const a of Object.values(STOCK_MEDIA)){try{const info=await inspect(path.join(target,a.key+'.mp4'));manifest[a.key]={url:a.localUrl,...info,sourceUrl:a.sourceUrl,licenseUrl:a.licenseUrl};}catch{}}
 if(args.includes('--check')){
  for(const a of selection)console.log(`${manifest[a.key]?'CACHED':'REMOTE ONLY'}: ${a.key}`);
  console.log(`${Object.keys(manifest).length}/${Object.keys(STOCK_MEDIA).length} clips cached. Remote-only clips require the publisher CDN.`);return;
 }
 for(const a of selection){
  const file=path.join(target,a.key+'.mp4');
  try{
   if(!manifest[a.key]){console.log(`Downloading ${a.key}…`);await fetchFile(a.remoteUrl,file);}else console.log(`Using verified cache: ${a.key}`);
   if(args.includes('--compact')){try{await compact(file);}catch(error){console.warn(`Compression skipped for ${a.key}: ${error.message}. Original remains available.`);}}
   manifest[a.key]={url:a.localUrl,...await inspect(file),sourceUrl:a.sourceUrl,licenseUrl:a.licenseUrl};
   await writeManifest(manifest);console.log(`Saved ${a.localUrl}`);
  }catch(error){failures++;console.error(`FAILED ${a.key}: ${error.message}${error.cause?.message?' — '+error.cause.message:''}`);}
 }
 await writeManifest(manifest);
 console.log(`Cached ${Object.keys(manifest).length}/${Object.keys(STOCK_MEDIA).length}; this run failed for ${failures} clip(s).`);
 if(failures)process.exitCode=1;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
