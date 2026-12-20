// Read-only preflight for a backed-up, isolated database. Never imports application models (no auto-index or seed).
const { createRequire } = require('node:module');
const path = require('node:path');
async function main() {
  const uri = process.env.VERIFICATION_AUDIT_MONGO_URI;
  const dbName = process.env.VERIFICATION_AUDIT_DB_NAME;
  if (process.env.VERIFICATION_AUDIT_CONFIRM !== 'isolated-copy' || !uri || !dbName || !/(?:_dev|_test|_staging|_audit)(?:_[a-z0-9]+)?$/i.test(dbName)) {
    console.error('Refused: use an isolated backup with an explicit _dev/_test/_staging/_audit database name and confirmation.');
    process.exitCode = 2; return;
  }
  const requireClient = createRequire(path.resolve(__dirname, '../apps/client/api/package.json'));
  const { MongoClient } = requireClient('mongoose').mongo;
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  const total = async (collection, pipeline) => (await collection.aggregate([...pipeline, {$count:'count'}], {maxTimeMS:30000}).toArray())[0]?.count || 0;
  try {
    await client.connect();
    const db = client.db(dbName), profiles = db.collection('patientprofiles'), verifications = db.collection('patientverifications'), docs = db.collection('User_Documents');
    const pendingJoin = [{$match:{status:'pending'}},{$lookup:{from:'patientprofiles',localField:'patientId',foreignField:'_id',as:'profile'}}];
    const summary = {
      duplicatePendingProfiles: await total(verifications,[{$match:{status:'pending'}},{$group:{_id:'$patientId',n:{$sum:1}}},{$match:{n:{$gt:1}}}]),
      pendingWithoutProfile: await total(verifications,[...pendingJoin,{$match:{profile:{$size:0}}}]),
      pendingWithNonPendingProfile: await total(verifications,[...pendingJoin,{$unwind:'$profile'},{$match:{'profile.identityStatus':{$ne:'pending'}}}]),
      pendingOwnerMismatch: await total(verifications,[...pendingJoin,{$unwind:'$profile'},{$match:{patientUserId:{$exists:true,$ne:null},$expr:{$ne:['$patientUserId','$profile.userId']}}}]),
      orphanPendingProfiles: await total(profiles,[{$match:{identityStatus:'pending'}},{$lookup:{from:'patientverifications',localField:'_id',foreignField:'patientId',pipeline:[{$match:{status:'pending'}},{$limit:1}],as:'pending'}},{$match:{pending:{$size:0}}}]),
      legacyPendingSubmissions: await verifications.countDocuments({status:'pending',evidenceVersion:{$nin:[1,2]}},{maxTimeMS:30000}),
      activeLegacyIdentityDocuments: await docs.countDocuments({documentType:{$in:['national_id_front','national_id_back','profile_photo']},isActiveVersion:true,serviceCatalogId:null,serviceAccessId:null,storageKey:/^documents\/patients\//,evidenceSha256:{$exists:false}},{maxTimeMS:30000})
    };
    const indexes = await verifications.indexes();
    summary.pendingUniqueIndexPresent = indexes.some(i=>i.unique===true && Object.keys(i.key).length===1 && i.key.patientId===1 && i.partialFilterExpression?.status==='pending');
    console.log(JSON.stringify(summary,null,2));
    if (summary.duplicatePendingProfiles || summary.pendingWithoutProfile || summary.pendingWithNonPendingProfile || summary.pendingOwnerMismatch) process.exitCode=3;
  } finally { await client.close(); }
}
main().catch(()=>{console.error('Verification audit failed. Check connection, dependencies and database read permissions. No write was attempted.');process.exitCode=1;});
