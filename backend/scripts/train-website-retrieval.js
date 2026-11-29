'use strict';
const fs=require('node:fs'),path=require('node:path');
const {compileWebsiteSources}=require('../services/websiteSources'),{fit,evaluate}=require('../services/websiteLearning');
(async()=>{
 if(process.argv.includes('--bundled-only')){
  const documents=compileWebsiteSources(),model=fit(documents),metrics=evaluate(model,documents),dir=path.resolve(__dirname,'../models-ai');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'website-retrieval-v1.json'),JSON.stringify({provenance:'Bundled public service catalog and exact public About and Contact defaults; not the owner\'s live database.',model,metrics},null,2)+'\n');
  console.log(JSON.stringify({algorithm:model.algorithm,documents:model.documentCount,vocabulary:model.vocabularySize,fingerprint:model.fingerprint,metrics,scope:'bundled public services + public About and Contact defaults',generativeWeightsTrained:false},null,2));return;
 }
 require('../config/env');const mongoose=require('mongoose');try{await mongoose.connect(process.env.MONGO_URI);const result=await require('../services/websiteLearning').trainCurrent();console.log(JSON.stringify(result,null,2));}finally{await mongoose.disconnect();}
})().catch(e=>{console.error('Retrieval training failed:',e.message);process.exitCode=1;});
