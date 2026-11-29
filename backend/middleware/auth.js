const jwt=require('jsonwebtoken');
const Admin=require('../models/Admin');
const session=require('../utils/adminSession');
module.exports=async function auth(req,res,next){
 const header=String(req.headers.authorization||'');
 if(!header.startsWith('Bearer '))return res.status(401).json({success:false,message:'Authentication required'});
 const token=header.slice(7).trim();if(!token||token.length>4096)return res.status(401).json({success:false,message:'Invalid authentication token'});
 let claims;
 try{claims=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'coffeecodehub-api',audience:'coffeecodehub-admin'});}
 catch{return res.status(401).json({success:false,message:'Invalid or expired token'});}
 if(!/^[a-f0-9]{24}$/i.test(String(claims.id||''))||claims.role!=='admin')return res.status(403).json({success:false,message:'Administrator access required'});
 try{
  const admin=await Admin.findById(claims.id).select('_id role isActive passwordHash').lean();
  if(!admin||admin.isActive!==true||admin.role!=='admin'||!session.matches(admin,claims.sv))return res.status(401).json({success:false,message:'Session expired or account changed. Please sign in again.'});
  req.admin=claims;next();
 }catch(error){next(error);}
};
