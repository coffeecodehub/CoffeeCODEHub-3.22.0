const {randomInt}=require('node:crypto');
const {fail}=require('../utils/validation');
const {specialties}=require('./roleAssessments');
const q=(question,options,correct)=>({question,options,correct});
const common=[
 q('A task is unclear. What should you do first?',['Ask a focused question about the requirement','Guess and hide the uncertainty','Ignore the task','Wait until the deadline'],0),
 q('What is a useful progress update?',['Only saying “busy”','Sharing completed work, blockers and next steps','Not replying','Sending unrelated links'],1),
 q('You may miss a deadline. What is the best response?',['Hide the delay','Delete the work','Tell the team early and agree on a revised plan','Stop communicating'],2),
 q('How should a client password be handled?',['Post it in a public chat','Put it in a public repository','Reuse it everywhere','Use an approved secure sharing method'],3),
];
const banks={
 design:[q('What does a wireframe show first?',['Page structure and hierarchy','Server passwords','Final source code','Hosting bills'],0),q('What helps make a form accessible?',['Labels and readable contrast','Tiny text','Instructions only through color','Hidden errors'],0),q('What is a design system for?',['Consistent reusable UI patterns','Replacing all research','Storing invoices','Uploading passwords'],0),q('What should guide a product-design decision?',['User needs and business goals','Random decoration','Only personal taste','Making every screen different'],0)],
 marketing:[q('What is a conversion?',['A visitor completing a desired action','A larger image','A broken link','A server restart'],0),q('What should guide a content calendar?',['Audience needs and campaign goals','Random posting','Only competitors’ colors','Posting the same thing every hour'],0),q('A campaign performs poorly. What should you check first?',['Analytics, audience and recent changes','Delete the brand logo','Ignore the data','Buy unrelated followers'],0),q('What is a useful SEO practice?',['Clear titles and helpful original content','Hidden keywords everywhere','Copying competitors’ pages','Broken internal links'],0)],
 video:[q('What helps a viewer understand a short video?',['A clear sequence and readable captions','Random scenes','Muted dialogue with no captions','Unrelated titles'],0),q('Before exporting a video for a client, what should be checked?',['Audio, spelling, dimensions and playback','Only the filename','Nothing','Only the desktop wallpaper'],0),q('Which media is appropriate for a client project?',['Assets with permission or a suitable license','Any stolen footage','Private recordings without permission','Anything with a watermark'],0),q('Why keep an editable project file?',['To make future revisions easier','To replace backups','To hide missing media','To prevent review'],0)],
 engineering:[q('What is version control used for?',['Tracking and managing code changes','Changing screen brightness','Replacing testing','Creating email accounts'],0),q('An API request fails. What should the app do?',['Handle the error and show useful feedback','Retry forever','Hide the error silently','Delete the user account'],0),q('Which practice helps secure an application?',['Validate input and authorize protected actions','Expose secrets in frontend code','Trust every browser value','Remove authentication'],0),q('What should happen before publishing a change?',['Test expected and failure cases','Skip code review and tests','Change unrelated features','Delete the previous version'],0)],
 operations:[q('How should several urgent requests be managed?',['Clarify priority and communicate realistic commitments','Promise everything immediately','Ignore all requests','Choose at random'],0),q('Why document an agreed process?',['To keep work consistent and handovers clear','To avoid all communication','To remove ownership','To hide decisions'],0),q('A teammate reports a blocker. What helps most?',['Clarify the problem and agree on an owner and next action','Blame them immediately','Ignore it','Change the topic'],0),q('What is a useful project milestone?',['A clear outcome with an owner and target date','An unclear promise','An unrelated task','A list with no completion criteria'],0)]
};
function categoryFor(role=''){const v=String(role).toLowerCase();if(/video|motion|editor|animat/.test(v))return 'video';if(/design|ui\b|ux\b|graphic/.test(v))return 'design';if(/market|social|content|seo|search engine optimi[sz]ation/.test(v))return 'marketing';if(/develop|engineer|program|frontend|backend|full.?stack|software|mobile|android|flutter|react native|\bios\b|web|qa|test/.test(v))return 'engineering';if(/operat|manage|admin|support|hr|recruit|project/.test(v))return 'operations';return 'general';}
function shuffle(items){const a=[...items];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
function generateQuiz(role){return shuffle([...shuffle(common).slice(0,3),...shuffle(banks[categoryFor(role)]||banks.operations).slice(0,3)]).map(item=>{const order=shuffle(item.options.map((option,index)=>({option,index})));return {question:item.question,options:order.map(x=>x.option),correct:order.findIndex(x=>x.index===item.correct)};});}
function scoreQuiz(questions,answers){if(!Array.isArray(questions)||!questions.length)fail('Generate and assign a test before accepting answers.',409);if(!Array.isArray(answers)||answers.length!==questions.length)fail('Answer every question before submitting.');let score=0;for(let i=0;i<questions.length;i++){const answer=answers[i];if(!Number.isInteger(answer)||answer<0||answer>=questions[i].options.length)fail('Answer every question with one valid option.');if(answer===questions[i].correct)score++;}return {score,maxScore:questions.length};}
function candidateQuestions(questions=[]){return questions.map(({question,options},id)=>({id,question,options}));}
const categories=['general','engineering','design','marketing','video','operations',...specialties.map(role=>role.key)];
const categoryLabels={general:'General teamwork',engineering:'Development & engineering',design:'Design & UX',marketing:'Marketing & content',video:'Video & motion',operations:'Operations & support',...Object.fromEntries(specialties.map(role=>[role.key,role.label]))};
function defaultTemplate(category='general') {
  if(!categories.includes(category)) fail('Unknown quiz category.',404);
  const specialty=specialties.find(role=>role.key===category);
  const roleBank=specialty?specialty.questions.map(([question,options,correct])=>q(question,options,correct)):banks[category];
  const questions=category==='general' ? [...common,...banks.operations.slice(0,2)] : [...common.slice(0,3),...roleBank.slice(0,3)];
  return {category,title:`${categoryLabels[category]} — introductory quiz`,instructions:'Choose one answer for each question. This is an introductory assessment; take your time and answer independently. Your application and results will be reviewed by our team.',questions:structuredClone(questions),shuffle:true,revision:0};
}
function validateTemplate(input,category) {
  if(!categories.includes(category)) fail('Unknown quiz category.',404);
  const title=String(input?.title||'').trim();const instructions=String(input?.instructions||'').trim();
  if(!title || title.length>180) fail('Quiz title is required and must be under 180 characters.');
  if(!instructions || instructions.length>4000) fail('Quiz instructions are required (maximum 4,000 characters).');
  if(!Array.isArray(input.questions)||input.questions.length<3||input.questions.length>30) fail('A quiz needs 3 to 30 questions.');
  const questions=input.questions.map((q,i)=>{
    const question=String(q?.question||'').trim();
    if(!question||question.length>500) fail(`Question ${i+1}: enter a question under 500 characters.`);
    if(!Array.isArray(q.options)||q.options.length<2||q.options.length>6) fail(`Question ${i+1}: provide 2 to 6 answer options.`);
    const options=q.options.map(o=>String(o).trim());
    if(options.some(o=>!o||o.length>300)||new Set(options.map(o=>o.toLowerCase())).size!==options.length) fail(`Question ${i+1}: answers must be nonempty, distinct and under 300 characters.`);
    if(!Number.isInteger(q.correct)||q.correct<0||q.correct>=options.length) fail(`Question ${i+1}: choose the correct answer.`);
    return {question,options,correct:q.correct};
  });
  return {category,title,instructions,questions,shuffle:input.shuffle!==false};
}
function questionsFromTemplate(template) {
  const clean=validateTemplate(template,template.category);
  if(!clean.shuffle)return structuredClone(clean.questions);
  return shuffle(clean.questions).map(item=>{const options=shuffle(item.options.map((option,index)=>({option,index})));return {question:item.question,options:options.map(x=>x.option),correct:options.findIndex(x=>x.index===item.correct)};});
}
module.exports={categoryFor,generateQuiz,scoreQuiz,candidateQuestions,categories,categoryLabels,defaultTemplate,validateTemplate,questionsFromTemplate};
