'use strict';
// Read-only setup checks: no seeding, index creation, discovery, provider calls or sending.
const fs=require('node:fs');
const path=require('node:path');
const readiness=require('../services/deploymentReadiness');
function parseArgs(args){
 const out={target:'sales',configOnly:false};
 for(let i=0;i<args.length;i++){
  const value=args[i];
  if(value==='--config-only')out.configOnly=true;
  else if(value.startsWith('--target='))out.target=value.slice('--target='.length);
  else if(value==='--target')out.target=args[++i];
  else throw new Error('Use --target=website or --target=sales, optionally with --config-only.');
 }
 if(!['website','sales'].includes(out.target))throw new Error('Target must be website or sales.');
 return out;
}
function frontendEnvironment(dotenv=require('dotenv')){
 const out={},root=path.resolve(__dirname,'../../frontend');
 for(const name of ['.env','.env.production','.env.local','.env.production.local']){
  try{const data=dotenv.parse(fs.readFileSync(path.join(root,name)));for(const key of ['NEXT_PUBLIC_API_URL','NEXT_PUBLIC_SITE_URL'])if(data[key]!==undefined)out[key]=data[key];}catch{}
 }
 return out;
}
async function run({env=process.env,nodeVersion=process.versions.node,target='sales',configOnly=false,frontendEnv={},connect}={}){
 const report=readiness.configReport({env,nodeVersion,target,configOnly,frontendEnv});
 if(configOnly)return readiness.databaseSkipped(report);
 if(report.checks.some(c=>c.id==='database.configuration'&&c.status==='fail'))return readiness.databaseFailed(report);
 let connection;
 try{
  connection=await (connect||defaultConnect)(env.MONGO_URI);
  await readiness.inspectDatabase(connection.db,report,{env});
 }catch(error){
  if(['MODULE_NOT_FOUND','ERR_MODULE_NOT_FOUND','ERR_REQUIRE_ESM','ERR_DLOPEN_FAILED','ERR_INVALID_PACKAGE_CONFIG'].includes(error?.code)){
   const failed=readiness.startupFailed(error,{target,configOnly,stage:'database.connect'});
   report.checks.push(...failed.checks);report.error=failed.error;report.errorCode=failed.errorCode;report.stage=failed.stage;
   return readiness.finish(report);
  }
  return readiness.databaseFailed(report,{error});
 }
 finally{await closeConnection(connection);}
 return readiness.finish(report);
}
async function closeConnection(connection){try{if(connection&&typeof connection.close==='function')await connection.close();}catch{}}
async function defaultConnect(uri){
 // A separate connection plus raw collection reads prevents Mongoose model init
 // from creating collections/indexes as an accidental side effect of checking.
 const mongoose=require('mongoose');
 const connection=mongoose.createConnection(uri,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:5000,connectTimeoutMS:5000,socketTimeoutMS:5000});
 try{await connection.asPromise();return connection;}
 catch(error){await closeConnection(connection);throw error;}
}
async function main(){
 let options;
 try{options=parseArgs(process.argv.slice(2));}catch(e){console.log(JSON.stringify({error:e.message,externalMessagesSent:0,calendarEventsCreated:0}));process.exitCode=2;return;}
 let stage='backend.environment';
 try{
  const dotenv=require('dotenv');
  const loaded=dotenv.config({path:path.resolve(__dirname,'../.env'),quiet:true});
  // Missing .env is valid on hosts that inject variables; unreadable files are not.
  if(loaded.error&&loaded.error.code!=='ENOENT')throw loaded.error;
  stage='frontend.environment';const frontendEnv=frontendEnvironment(dotenv);
  stage='configuration';const result=await run({...options,frontendEnv});
  result.environmentFileLoaded=!loaded.error;
  console.log(JSON.stringify(result,null,2));process.exitCode=result.exitCode;
 }catch(error){
  const result=readiness.startupFailed(error,{...options,stage});
  console.log(JSON.stringify(result,null,2));process.exitCode=result.exitCode;
 }
}
module.exports={parseArgs,run,frontendEnvironment};
if(require.main===module)main().catch(error=>{const result=readiness.startupFailed(error);console.log(JSON.stringify(result,null,2));process.exitCode=1;});
