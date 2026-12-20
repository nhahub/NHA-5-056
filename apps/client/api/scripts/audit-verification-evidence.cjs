'use strict';
// Read-only inventory. Counts are candidates for policy review, not authorization to delete.
// No .env is loaded implicitly, no object keys/IDs emitted, no R2 requests or mutations.
const args=process.argv.slice(2);
const maxTimeMS=5000;
async function inventory(db, now=new Date()) {
  const cutoff=new Date(now.getTime()-30*86400000);
  const checks=db.collection('provideridentitychecks');
  const docs=db.collection('User_Documents');
  const expiredCapture=db.collection('patientcapturesessions');
  const [superseded, inactive, expired] = await Promise.all([
    checks.aggregate([
      {$match:{'supersededSelfies.0':{$exists:true}}},
      {$unwind:'$supersededSelfies'},
      {$group:{_id:null,total:{$sum:1},olderThan30Days:{$sum:{$cond:[{$and:[{$eq:[{$type:'$supersededSelfies.supersededAt'},'date']},{$lte:['$supersededSelfies.supersededAt',cutoff]}]},1,0]}}}}
    ],{maxTimeMS}).toArray(),
    docs.countDocuments({storageProvider:'r2',isActiveVersion:false,uploadedAt:{$lte:cutoff}},{maxTimeMS}),
    expiredCapture.countDocuments({expiresAt:{$lte:now}},{maxTimeMS})
  ]);
  return {readOnly:true,supersededProviderSelfies:superseded[0]?.total||0,supersededOlderThan30Days:superseded[0]?.olderThan30Days||0,inactiveR2DocumentVersionsOlderThan30Days:inactive,expiredPatientCaptureRows:expired,warning:'Age is not a deletion policy. References, legal retention, review history and actual R2 inventory must be reconciled before any deletion.'};
}
async function main(){
  if(args.length===0||args.length===1&&args[0]==='--plan') {console.log('Read-only aggregate inventory of superseded provider selfie references, older inactive private document versions, and expired patient capture rows. No deletion. --run requires explicit MONGO_URI and MONGO_DB_NAME with read-only credentials.');return;}
  if(args.length!==1||args[0]!=='--run'||process.env.NODE_ENV==='production'||!process.env.MONGO_URI||!process.env.MONGO_DB_NAME) throw Error('Refusing inventory without explicit non-production connection settings');
  const mongoose=require('mongoose');
  try {await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME,autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:5000});console.log(JSON.stringify(await inventory(mongoose.connection.db)));}
  finally {await mongoose.disconnect();}
}
if(require.main===module)main().catch(()=>{console.error('Evidence inventory failed or was blocked. No mutation performed.');process.exitCode=1;});
module.exports={inventory};
