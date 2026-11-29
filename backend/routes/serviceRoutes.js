const r=require('express').Router(),c=require('../controllers/crudController'),auth=require('../middleware/auth'),M=require('../models/Service');
const {definition,enrich,publicServices}=require('../services/serviceCatalog');
const x=c(M,{publicFilter:()=>({isActive:true})});
// Missing/incomplete seeded entries use the six owner-approved service definitions.
// Read inactive entries as well so a deliberate admin unpublish is never resurrected.
r.get('/',async(req,res)=>{const rows=await M.find().sort({displayOrder:1,createdAt:-1});res.json({success:true,data:publicServices(rows)});});
r.get('/admin',auth,async(req,res)=>res.json({success:true,data:await M.find().sort({displayOrder:1,createdAt:-1})}));
r.get('/:slug',async(req,res)=>{
 const exact=await M.findOne({slug:req.params.slug});
 if(exact){if(exact.isActive===false)return res.status(404).json({success:false,message:'Not found'});return res.json({success:true,data:enrich(exact)});}
 const base=definition(req.params.slug);if(!base)return res.status(404).json({success:false,message:'Not found'});
 const rows=await M.find({slug:{$in:[base.slug,...base.aliases]}}).sort({displayOrder:1});
 const item=publicServices(rows).find(s=>s.key===base.key);
 if(!item)return res.status(404).json({success:false,message:'Not found'});
 res.json({success:true,data:item});
});
r.post('/',auth,x.create);r.put('/:id',auth,x.update);r.delete('/:id',auth,x.remove);module.exports=r;
