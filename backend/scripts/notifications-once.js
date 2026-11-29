require('../config/env');
const mongoose=require('mongoose');
const {processNotifications}=require('../services/ownerNotifications');
(async()=>{await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:10000});const total=await processNotifications({limit:20});console.log('Notifications processed:',total);await mongoose.disconnect();})().catch(e=>{console.error('[notify-once]',e.message);process.exitCode=1;});
