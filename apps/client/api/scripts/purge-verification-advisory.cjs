'use strict';
require('dotenv').config({path:require('node:path').join(__dirname,'../.env')});
const mongoose=require('mongoose');
const Patient=require('../src/models/PatientVerification');
const Provider=require('../src/models/ProviderIdentityCheck');
const Advisory=require('../src/models/DocumentAdvisory');
const {expiredFilter,purgeExpired}=require('../src/verification-ai/privacy');
async function main(){
 if(!process.env.MONGO_URI||!process.env.MONGO_DB_NAME)throw Error('Explicit MONGO_URI and MONGO_DB_NAME required');
 await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME,autoIndex:false,autoCreate:false});
 const now=new Date(), filter=expiredFilter(now);
 if(process.argv.includes('--apply')){
  if(process.env.ALLOW_ADVISORY_PURGE!=='true')throw Error('Set ALLOW_ADVISORY_PURGE=true after checking the database and backups');
  console.log(JSON.stringify(await purgeExpired({Patient,Provider,Advisory},now)));
 }else{
  console.log(JSON.stringify({dryRun:true,patient:await Patient.countDocuments(filter),provider:await Provider.countDocuments(filter),documents:await Advisory.countDocuments({expiresAt:{$lte:now}})}));
 }
}
main().catch(()=>{console.error('Advisory retention command failed');process.exitCode=1;}).finally(()=>mongoose.disconnect());
