const r=require('express').Router();
const auth=require('../middleware/auth');
const Service=require('../models/Service');
const Project=require('../models/Project');
const Review=require('../models/Review');
const Lead=require('../models/Lead');
const Blog=require('../models/Blog');
const Team=require('../models/TeamMember');
const TeamApplication=require('../models/TeamApplication');

r.get('/',auth,async(req,res)=>{
  const [services,projects,reviews,leads,blogs,team,applications,pendingApplications,testAssigned,approved,issuedCertificates,recentLeads,recentApplications]=await Promise.all([
    Service.countDocuments({isActive:true}),
    Project.countDocuments({isPublished:true}),
    Review.countDocuments({status:{$ne:'rejected'}}),
    Lead.countDocuments({source:{$ne:'assistant'}}),
    Blog.countDocuments({status:'published'}),
    Team.countDocuments({isActive:true}),
    TeamApplication.countDocuments({}),
    TeamApplication.countDocuments({status:{$in:['new','under-review']}}),
    TeamApplication.countDocuments({'assignedTest.status':{$in:['assigned','submitted','reviewed']}}),
    TeamApplication.countDocuments({employmentType:{$in:['employee','intern']}}),
    TeamApplication.countDocuments({'certificate.issued':true}),
    Lead.find({source:{$ne:'assistant'}}).sort({createdAt:-1}).limit(5).select('clientName email selectedService status createdAt').lean(),
    TeamApplication.find().sort({createdAt:-1}).limit(5).select('fullName email appliedFor desiredRole status employmentType createdAt').lean(),
  ]);
  res.json({success:true,data:{services,projects,reviews,leads,blogs,team,applications,pendingApplications,testAssigned,approved,issuedCertificates,recentLeads,recentApplications}})
});
module.exports=r;
