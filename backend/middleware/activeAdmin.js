"use strict";
const Admin=require('../models/Admin');
module.exports=async function activeAdmin(req,res,next){
 try{
  if(!/^[a-f\d]{24}$/i.test(String(req.admin?.id||'')))return res.status(403).json({success:false,message:'Active administrator required.'});
  const admin=await Admin.findById(req.admin.id).select('_id role isActive').lean();
  if(!admin||!admin.isActive||admin.role!=='admin')return res.status(403).json({success:false,message:'Active administrator required.'});
  next();
 }catch(error){next(error);}
};
