const r=require('express').Router();
const auth=require('../middleware/auth');const Card=require('../models/EmployeeCard');
const {fail,text,validId,validEmail,webUrl}=require('../utils/validation');
const {documentSettings}=require('../services/certificateService');
const {renderEmployeeCard,employeeCardPDF,cardPhotoSnapshot}=require('../services/documentService');
r.use(auth,(req,res,next)=>{res.set('Cache-Control','no-store');next();});
function input(body){
 const data={};for(const key of ['employeeId','fullName','designation','department']){data[key]=text(body[key],key==='fullName'?120:100);if(!data[key])throw fail(400,`${key} is required.`);}
 if(data.employeeId.length>50)throw fail(400,'Employee ID must be at most 50 characters.');
 data.email=text(body.email,254).toLowerCase();if(!validEmail(data.email))throw fail(400,'A valid work email is required.');
 data.website=webUrl(body.website||process.env.SITE_URL||'https://coffeecodehub.com','Company website');if(!data.website)throw fail(400,'Company website is required.');
 data.photo=text(body.photo,2000);data.returnText=text(body.returnText||'If found, please return this card to CoffeeCODEHub.',180);
 data.cardType=['employee','intern','contractor'].includes(body.cardType)?body.cardType:'employee';data.accentColor=/^#[a-f\d]{6}$/i.test(body.accentColor||'')?body.accentColor:'#1557D2';
 for(const key of ['issuedAt','expiresAt']){data[key]=body[key]?new Date(body[key]):null;if(data[key]&&Number.isNaN(data[key].getTime()))throw fail(400,`${key} is invalid.`);}
 if(data.issuedAt&&data.expiresAt&&data.expiresAt<data.issuedAt)throw fail(400,'Expiry cannot be before issue date.');return data;
}
async function find(id,{snapshot=false}={}){if(!validId(id))throw fail(404,'Card not found.');let query=Card.findById(id);if(snapshot)query=query.select('+photoSnapshot');const card=await query;if(!card)throw fail(404,'Card not found.');return card;}
async function ensureSnapshot(card){if(card.photoSnapshot?.length||!card.photo)return card;try{card.photoSnapshot=await cardPhotoSnapshot(card.photo);await card.save();}catch(e){throw fail(400,`Employee photo could not be prepared for download: ${e.message}`);}return card;}
r.get('/',async(req,res)=>res.json({success:true,data:await Card.find().sort({createdAt:-1}).lean()}));
r.post('/preview',async(req,res)=>{const data=input(req.body);if(data.photo)data.photoSnapshot=await cardPhotoSnapshot(data.photo);res.type('image/png').send(await renderEmployeeCard(data,req.query.side==='back'?'back':'front',await documentSettings()));});
r.post('/',async(req,res)=>{const data=input(req.body);if(data.photo)data.photoSnapshot=await cardPhotoSnapshot(data.photo);res.status(201).json({success:true,data:await Card.create({...data,createdBy:req.admin.id})});});
r.put('/:id',async(req,res)=>{const old=await find(req.params.id,{snapshot:true});const data=input(req.body);if(data.photo!==old.photo)data.photoSnapshot=data.photo?await cardPhotoSnapshot(data.photo):null;else if(old.photoSnapshot?.length)data.photoSnapshot=old.photoSnapshot;res.json({success:true,data:await Card.findByIdAndUpdate(req.params.id,{$set:data},{returnDocument:'after',runValidators:true})});});
r.get('/:id/pdf',async(req,res)=>{const card=await ensureSnapshot(await find(req.params.id,{snapshot:true}));res.set('Content-Disposition','attachment; filename="employee-card.pdf"').type('application/pdf').send(await employeeCardPDF(card,await documentSettings()));});
r.get('/:id/png',async(req,res)=>{const card=await ensureSnapshot(await find(req.params.id,{snapshot:true}));res.type('image/png').send(await renderEmployeeCard(card,req.query.side==='back'?'back':'front',await documentSettings()));});
r.delete('/:id',async(req,res)=>{await find(req.params.id);await Card.deleteOne({_id:req.params.id});res.json({success:true});});
module.exports=r;
