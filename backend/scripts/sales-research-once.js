require('../config/env');
const mongoose=require('mongoose');
(async()=>{try{if(process.env.CCH_RESEARCH_ENABLED==='false')throw new Error('Research disabled.');await mongoose.connect(process.env.MONGO_URI);await require('../services/salesResearchWorker').processOne();}catch(e){console.error(e.message);process.exitCode=1;}finally{await mongoose.disconnect();}})();
