'use strict';
const {isReferenced}=require('../src/services/evidenceReferences');
const PREFIXES=['documents/patients/','documents/providers/'];
const MAX_OBJECTS=200, AGE_MS=30*86400000;
function serverKey(key){return typeof key==='string'&&/^documents\/(patients|providers)\/[0-9a-f]{24}\/[a-zA-Z0-9_-]{1,40}\/\d{13}-[0-9a-f]{32}\.[a-z0-9]+$/.test(key);}
async function reconcile(db,list,now=new Date()){
 const result={readOnly:true,complete:false,scanned:0,recent:0,legacyOrUnknown:0,referenced:0,retiredCandidates:0,untrackedCandidates:0};
 for(const prefix of PREFIXES){
  let cursor;
  do{
   const remaining=MAX_OBJECTS-result.scanned;
   if(remaining<=0)return result;
   const page=await list(prefix,cursor,Math.min(remaining,50));
   if(!Array.isArray(page.Contents)||page.Contents.length>Math.min(remaining,50))throw Error('Invalid list response');
   for(const object of page.Contents){
    result.scanned++;
    const key=object.Key;
    if(!serverKey(key)||!key.startsWith(prefix)){result.legacyOrUnknown++;continue;}
    const modified=new Date(object.LastModified).getTime();
    if(!Number.isFinite(modified)||modified>now.getTime()-AGE_MS){result.recent++;continue;}
    if(await isReferenced(db,{key},{includeCurrentDocuments:true})){result.referenced++;continue;}
    const retired=await db.collection('evidenceretirements').findOne({storageProvider:'r2',storageKey:key},{projection:{_id:1,retiredAt:1},maxTimeMS:5000});
    if(retired){const at=new Date(retired.retiredAt).getTime();if(!Number.isFinite(at)||at>now.getTime()-AGE_MS)result.recent++;else result.retiredCandidates++;}else result.untrackedCandidates++;
   }
   if(!page.IsTruncated)break;
   if(!page.NextContinuationToken||page.NextContinuationToken===cursor||!page.Contents.length)throw Error('Incomplete listing');
   cursor=page.NextContinuationToken;
  }while(true);
 }
 result.complete=true;return result;
}
async function main(){
 const argv=process.argv.slice(2);
 if(!argv.length||(argv.length===1&&argv[0]==='--plan')){console.log('Read-only comparison of up to 200 private document objects with known DB references. No keys, URLs or IDs are printed; no deletion is possible. --run requires isolated read-only Mongo/R2 credentials supplied explicitly.');return;}
 if(argv.length!==1||argv[0]!=='--run'||process.env.NODE_ENV==='production'||process.env.EVIDENCE_RECONCILE_READ_ONLY!=='true')throw Error('Refused');
 const keys=['MONGO_URI','MONGO_DB_NAME','EVIDENCE_R2_ENDPOINT','EVIDENCE_R2_BUCKET','EVIDENCE_R2_READ_KEY','EVIDENCE_R2_READ_SECRET'];
 if(keys.some(k=>!process.env[k]))throw Error('Missing explicit credentials');
 if(!/^[a-zA-Z0-9_-]+(?:_test|_dev|_reconcile)$/.test(process.env.MONGO_DB_NAME))throw Error('Use isolated DB');
 if(!/^[a-z0-9-]+-(?:test|dev|reconcile)$/.test(process.env.EVIDENCE_R2_BUCKET))throw Error('Use isolated bucket');
 const endpoint=new URL(process.env.EVIDENCE_R2_ENDPOINT);
 if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.port||endpoint.pathname!=='/'||endpoint.search||endpoint.hash||!endpoint.hostname.endsWith('.r2.cloudflarestorage.com'))throw Error('Invalid R2 endpoint');
 const mongoose=require('mongoose');const {S3Client,ListObjectsV2Command}=require('@aws-sdk/client-s3');
 const client=new S3Client({endpoint:endpoint.origin,region:'auto',forcePathStyle:true,credentials:{accessKeyId:process.env.EVIDENCE_R2_READ_KEY,secretAccessKey:process.env.EVIDENCE_R2_READ_SECRET},maxAttempts:2});
 try{await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME,autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:5000});
  const result=await reconcile(mongoose.connection.db,async(Prefix,ContinuationToken,MaxKeys)=>{const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);try{const page=await client.send(new ListObjectsV2Command({Bucket:process.env.EVIDENCE_R2_BUCKET,Prefix,ContinuationToken,MaxKeys}),{abortSignal:abort.signal});return {...page,Contents:page.Contents||[]};}finally{clearTimeout(timer);}});
  console.log(JSON.stringify(result));if(!result.complete)process.exitCode=2;
 }finally{client.destroy();await mongoose.disconnect();}
}
if(require.main===module)main().catch(()=>{console.error('Evidence reconciliation failed or was blocked. No mutation performed.');process.exitCode=1;});
module.exports={reconcile,serverKey};
