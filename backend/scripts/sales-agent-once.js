'use strict';
require('../config/env');
const mongoose=require('mongoose');
(async()=>{try{await mongoose.connect(process.env.MONGO_URI);await require('../models/SalesAutomation').ensureIndexes();const result=await require('../services/autopilot/engine').getEngine().tick();console.log(JSON.stringify(result,null,2));if(result.error)process.exitCode=1;}catch(e){console.error('Sales worker failed:',e.message);process.exitCode=1;}finally{await mongoose.disconnect();}})();
