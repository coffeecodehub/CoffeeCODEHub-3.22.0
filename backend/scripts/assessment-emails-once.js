require('../config/env');const mongoose=require('mongoose');
const outbox=require('../services/emailOutbox');
(async()=>{await mongoose.connect(process.env.MONGO_URI,{serverSelectionTimeoutMS:10000});for(let i=0;i<10;i++)await outbox.tick();await mongoose.disconnect();console.log('Assessment email outbox pass completed.');})().catch(e=>{console.error('[assessment emails]',e.message);process.exitCode=1;mongoose.disconnect().catch(()=>{});});
