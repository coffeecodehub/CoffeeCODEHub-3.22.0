const r=require('express').Router(),c=require('../controllers/reviewController'),auth=require('../middleware/auth'),upload=require('../middleware/upload');
const limit=require('express-rate-limit')({windowMs:3600000,max:12,standardHeaders:true,legacyHeaders:false});
r.post('/',limit,upload.single('proofScreenshot'),c.create);
r.get('/',async(req,res)=>c.listApproved(req,res));
r.get('/admin',auth,c.list);
r.put('/:id',auth,c.update);
r.delete('/:id',auth,c.remove);
module.exports=r;
