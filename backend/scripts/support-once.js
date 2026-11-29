// Optional cron recovery for queued chat replies. A persistent backend is recommended for live chat.
const path=require('node:path');try{process.loadEnvFile(path.resolve(__dirname,'../.env'));}catch(e){if(e.code!=='ENOENT')throw e;}
const mongoose=require('mongoose');
(async()=>{try{await mongoose.connect(process.env.MONGO_URI);await require('../services/supportNotices').processSupportNotices({limit:10});console.log('Replies processed:',await require('../services/supportReplyQueue').processReplies({limit:3}));}finally{await mongoose.disconnect();}})().catch(e=>{console.error('Support worker:',e.message);process.exitCode=1;});
