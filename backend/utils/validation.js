const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function fail(message,status=400){if(typeof message==='number'){const code=message;message=status;status=code;}const error=new Error(String(message));error.status=status;throw error;}
function text(value,max=300){return typeof value==='string'?value.trim().slice(0,max):'';}
function validEmail(value){return typeof value==='string' && value.length<=254 && EMAIL.test(value.trim());}
function webUrl(value,{optional=true}={}){const v=text(value,1500);if(!v&&optional)return '';try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error();return u.href;}catch{fail('Please enter a valid http or https URL.');}}
function applicationInput(body={}){
 const result={};
 const fields={fullName:120,phone:40,city:100,desiredRole:120,experienceLevel:100,skills:300,education:300,availability:300,coverLetter:4000};
 for(const [key,max] of Object.entries(fields)){result[key]=text(body[key],max);if(!result[key])fail(`Please complete ${key.replace(/([A-Z])/g,' $1').toLowerCase()}.`);}
 if(result.coverLetter.length<20)fail('Please add at least 20 characters about your skills and motivation.');
 if(!validEmail(body.email))fail('Enter a valid email address.');
 if(!/^[+()\d\s.-]{7,40}$/.test(result.phone)||result.phone.replace(/\D/g,'').length<7)fail('Enter a valid phone number.');
 if(!['employee','intern','both'].includes(body.appliedFor))fail('Choose employee, intern, or both.');
 if(body.consent!==true)fail('Please confirm that your application details may be used for recruitment.');
 result.email=text(body.email,254).toLowerCase();result.appliedFor=body.appliedFor;
 for(const key of ['portfolioUrl','linkedinUrl','resumeUrl'])result[key]=webUrl(body[key]);
 result.consentAt=new Date();return result;
}
function validId(id){return typeof id==='string' && /^[0-9a-f]{24}$/i.test(id);}
module.exports={fail,text,validEmail,webUrl,applicationInput,validId};
