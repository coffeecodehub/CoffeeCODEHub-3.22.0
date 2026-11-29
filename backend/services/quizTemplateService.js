const Template=require('../models/QuizTemplate');
const {categoryFor,defaultTemplate,questionsFromTemplate}=require('./assessmentService');
const {specialtyFor}=require('./roleAssessments');
async function assessmentFor(role) {
 const category=categoryFor(role);
 const specialty=specialtyFor(role,category);
 let template=specialty?await Template.findOne({category:specialty.key}).lean():null;
 if(!template)template=await Template.findOne({category}).lean() || defaultTemplate(specialty?.key||category);
 const questions=questionsFromTemplate(template);
 return {questions,assignedTest:{title:template.title,instructions:template.instructions,status:'assigned',maxScore:questions.length,assignedAt:new Date(),generatedAt:new Date(),templateCategory:category,templateKey:template.category,templateRevision:template.revision||0,emailStatus:'not-sent'}};
}
module.exports={assessmentFor};
