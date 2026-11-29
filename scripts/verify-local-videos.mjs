import fs from 'node:fs';import path from 'node:path';
const base=path.resolve('frontend/public/assets/videos');
const names=['web','software','mobile','design','wordpress','commerce','marketing','branding','teamwork','seo','video',...['web','app','social','design','video','search'].map(k=>'studio-v318/'+k)];
let ok=0;
for(const key of names){const file=path.join(base,`${key}.mp4`),poster=path.join(base,`${key}.jpg`);
 try{const b=fs.readFileSync(file);if(b.toString('ascii',4,8)!=='ftyp'||b.length>5*1024*1024||!fs.existsSync(poster))throw Error('Invalid MP4/poster/size');console.log('OK',key,b.length,'bytes');ok++;}
 catch(e){console.error('FAIL',key,e.message);}}
console.log(`Valid videos: ${ok}/${names.length}`);if(ok!==names.length)process.exitCode=1;
