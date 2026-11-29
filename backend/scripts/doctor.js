require('../config/env');
const mongoose=require('mongoose');const bcrypt=require('bcryptjs');
const {mediaConfig}=require('../services/mediaConfig');
async function main(){
 const c=mediaConfig();console.log('Storage:',c.provider);console.log('Cloudinary configuration:',c.hasCloudinary?'present (upload needed to verify)':c.partialCloudinary?'INCOMPLETE':'not configured');
 if(c.production&&c.provider==='unconfigured')process.exitCode=1;
 if(!process.env.MONGO_URI)throw new Error('MONGO_URI is missing in backend/.env.');
 await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:10000});console.log('Database: connected');
 const email=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase();const a=await require('../models/Admin').findOne({email});
 if(!a){console.log('Admin: not found. Run npm run admin:reset.');process.exitCode=1;return;}
 console.log('Admin active:',!!a.isActive);const match=await bcrypt.compare(process.env.ADMIN_PASSWORD||'',a.passwordHash||'');
 console.log('Stored password matches backend/.env:',match?'yes':'NO — use the stored password or run npm run admin:reset');
 if(!match||!a.isActive)process.exitCode=1;
 console.log('Email:',process.env.RESEND_API_KEY?'Resend configured':process.env.SMTP_HOST?'SMTP configured':'not configured — quizzes still open immediately; email requires setup');
 console.log('Portal recovery email:',require('../services/emailService').emailConfigured()?'provider configured; actual delivery needs testing':'not configured');
 console.log('Inquiry agent:',require('../services/intakeService').aiConfigured()?'AI configured; live provider test required':'guided fallback');
 const wa=require('../services/whatsappService').whatsappConfig();console.log('WhatsApp:',wa.ready?'configured; approved template and delivery test required':wa.reason);console.log('WhatsApp destination:',wa.recipient);
 console.log('Inquiry destination: direct WhatsApp, no admin-panel lead.');
 console.log('WhatsApp receipt tracking:',process.env.WHATSAPP_APP_SECRET&&process.env.WHATSAPP_VERIFY_TOKEN?'secrets present; HTTPS webhook subscription and real event still require verification':'not configured; API acceptance is not delivery confirmation');
 console.log('No secrets were printed.');
}
main().catch(e=>{console.error('Diagnostic:',e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
