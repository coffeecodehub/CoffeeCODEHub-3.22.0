const sharp=require('sharp');
const path=require('node:path');
const {loadAsset,brandLogo}=require('./documentAssets');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(w,h,body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const text=(x,y,s,size=24,other='')=>`<text x="${x}" y="${y}" ${other.includes('font-family=')?'':'font-family="Arial, sans-serif"'} font-size="${size}" ${other}>${esc(s)}</text>`;
async function imageLayer(source,w,h,left,top,{fallback='',cover=false,round=false}={}){
 const bytes=Buffer.isBuffer(source)?source:await loadAsset(source,fallback);if(!bytes)return null;
 let image=sharp(bytes,{limitInputPixels:40000000}).rotate().resize(w,h,{fit:cover?'cover':'contain',background:{r:255,g:255,b:255,alpha:0}}).png();
 let input=await image.toBuffer();
 if(round)input=await sharp(input).composite([{input:svg(w,h,`<circle cx="${w/2}" cy="${h/2}" r="${Math.min(w,h)/2}" fill="#fff"/>`),blend:'dest-in'}]).png().toBuffer();
 return {input,left,top};
}
async function renderCertificate(application,settings={}){
 const c=application.certificate||{};
 const name=String(c.recipientName||application.fullName||'Recipient Name').trim();
 const w=1461,h=1076;
 const nameSize=Math.max(42,Math.min(92,1700/Math.max(name.length,12)));
 const layers=await Promise.all([
  settings.ceoSignatureImage?imageLayer(settings.ceoSignatureImage,280,105,145,785):null,
  settings.founderSignatureImage?imageLayer(settings.founderSignatureImage,280,105,1018,785):null
 ]);
 let copy='';
 copy+=text(w/2,565,name,nameSize,'text-anchor="middle" fill="#0b2f78" font-family="Georgia, Times New Roman, serif" font-style="italic" font-weight="600"');
 if(c.layoutVersion===2){
  const role=String(c.roleLabel||application.desiredRole||'').trim();
  if(role)copy+=text(w/2,682,role,Math.min(33,1900/Math.max(role.length,1)),'text-anchor="middle" fill="#17386b" font-weight="600"');
  if(c.issuedAt){
   const date=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(c.issuedAt));
   copy+=text(w/2,721,'Issued '+date,23,'text-anchor="middle" fill="#425781"');
  }
 }
 if(c.certificateNumber)copy+=text(806,1001,c.certificateNumber,16,'text-anchor="middle" fill="#405d8e" letter-spacing="1"');
 layers.push({input:svg(w,h,copy),left:0,top:0});
 return sharp(path.join(__dirname,'../assets/certificate-reference-clean.png')).resize(w,h).composite(layers.filter(Boolean)).png().toBuffer();
}

async function cardPhotoSnapshot(source){
 if(!source)return null;
 const bytes=await loadAsset(source);
 if(!bytes)return null;
 return sharp(bytes,{limitInputPixels:40000000}).rotate().resize(512,512,{fit:'cover',position:'centre'}).webp({quality:88}).toBuffer();
}
function wrapLines(value,max=36){const words=String(value||'').split(/\s+/);const lines=[];let line='';for(const word of words){if((line+' '+word).trim().length>max&&line){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);return lines.slice(0,4);}
async function renderEmployeeCard(card,side='front',settings={}){
 const w=638,h=1011;const accent=/^#[a-fA-F0-9]{6}$/.test(card.accentColor||'')?card.accentColor:'#1557D2';
 let body=`<rect width="638" height="1011" rx="30" fill="#fff"/><path d="M0 0H638V244Q340 310 0 211Z" fill="#081a31"/><path d="M0 213Q110 340 0 565Z" fill="${accent}"/><path d="M638 125Q510 322 638 490Z" fill="${accent}"/><path d="M0 1011V960Q330 872 638 960V1011Z" fill="#081a31"/><path d="M0 952Q330 867 638 952" fill="none" stroke="${accent}" stroke-width="12"/><rect x="50" y="38" width="538" height="116" rx="18" fill="#fff"/>`;
 body+=text(w/2,194,'IT SERVICES PROVIDER',18,'text-anchor="middle" letter-spacing="4" fill="#fff"');
 const layers=[];const logo=await imageLayer(brandLogo(settings.logo),480,88,79,51);layers.push(logo);
 if(side==='back'){
  body+=text(319,345,'CARD INFORMATION',31,'text-anchor="middle" font-weight="700" fill="#0b1b31"');
  body+='<path d="M260 370H378" stroke="'+accent+'" stroke-width="4"/>';
  wrapLines(card.returnText||'If found, please return this card to CoffeeCODEHub.',40).forEach((line,i)=>{body+=text(319,415+i*27,line,22,'text-anchor="middle" fill="#475569"');});
  const QRCode=require('qrcode');const qr=await QRCode.toBuffer(card.website,{type:'png',width:220,margin:2,errorCorrectionLevel:'M'});layers.push({input:qr,left:209,top:540});
  body+=text(319,802,'Company website',20,'text-anchor="middle" fill="#475569"');
  body+=text(319,853,'coffeeCODEhub',31,'text-anchor="middle" font-weight="700" fill="#0b1b31"');
  if(card.expiresAt)body+=text(319,895,`Valid until ${new Date(card.expiresAt).toISOString().slice(0,10)}`,18,'text-anchor="middle" fill="#475569"');
 }else{
  body+='<circle cx="319" cy="362" r="132" fill="#fff" stroke="'+accent+'" stroke-width="8"/>';
  if(card.photoSnapshot?.length)layers.push(await imageLayer(Buffer.from(card.photoSnapshot),246,246,196,239,{cover:true,round:true}));
  else if(card.photo)layers.push(await imageLayer(card.photo,246,246,196,239,{cover:true,round:true}));
  else body+=text(319,385,String(card.fullName||'Employee').split(' ').map(x=>x[0]).slice(0,2).join(''),70,'text-anchor="middle" fill="'+accent+'"');
  body+=text(319,547,card.fullName,Math.min(36,800/Math.max(20,card.fullName.length)),'text-anchor="middle" font-weight="700" fill="#0b1b31"');
  body+=text(319,591,card.designation,Math.min(25,720/Math.max(28,card.designation.length)),'text-anchor="middle" fill="#475569"');
  body+='<path d="M250 628H388" stroke="'+accent+'" stroke-width="3"/>';
  [['Employee ID',card.employeeId],['Department',card.department],['Work email',card.email]].forEach(([label,value],i)=>{body+=text(70,686+i*61,label,19,'fill="#64748b"');body+=text(70,710+i*61,value,Math.min(23,760/Math.max(34,String(value).length)),'font-weight="600" fill="#172033"');});
  body+=`<rect x="177" y="858" width="284" height="47" rx="23" fill="#eff6ff" stroke="${accent}"/>`;
  body+=text(319,889,String(card.cardType||'employee').toUpperCase(),23,'text-anchor="middle" font-weight="700" fill="'+accent+'"');
 }
 body+=text(319,983,new URL(card.website).hostname,21,'text-anchor="middle" fill="#fff"');
 return sharp(svg(w,h,body)).composite(layers.filter(Boolean)).png().toBuffer();
}
async function imagePDF(images,{width,height,title}){
 const {PDFDocument}=require('pdf-lib');const doc=await PDFDocument.create();doc.setTitle(title);doc.setAuthor('CoffeeCODEHub');doc.setCreator('CoffeeCODEHub Document Center');
 for(const bytes of images){const png=await doc.embedPng(bytes);const drawWidth=Math.min(width,height*png.width/png.height);const drawHeight=drawWidth*png.height/png.width;doc.addPage([width,height]).drawImage(png,{x:(width-drawWidth)/2,y:(height-drawHeight)/2,width:drawWidth,height:drawHeight});}
 return Buffer.from(await doc.save());
}
async function certificatePDF(application,settings){return imagePDF([await renderCertificate(application,settings)],{width:841.89,height:595.28,title:`Certificate ${application.certificate?.certificateNumber||''}`});}
async function employeeCardPDF(card,settings){const pages=await Promise.all(['front','back'].map(side=>renderEmployeeCard(card,side,settings)));return imagePDF(pages,{width:54/25.4*72,height:85.6/25.4*72,title:`Employee card ${card.employeeId}`});}
module.exports={renderCertificate,renderEmployeeCard,certificatePDF,employeeCardPDF,wrapLines,cardPhotoSnapshot};
