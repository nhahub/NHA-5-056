'use strict';
// A dedicated process: Mongo is the durable work record, BullMQ is delivery only.
require('dotenv').config({path:require('node:path').join(__dirname,'../../.env')});
const mongoose=require('mongoose');
const {Queue,Worker}=require('bullmq');
const Redis=require('ioredis');
const {randomUUID}=require('node:crypto');
const PatientVerification=require('../models/PatientVerification');
const ProviderVerification=require('../models/ProviderIdentityCheck');
const providerPolicy=require('./providerPolicy');
const {currentEvidence}=require('./providerEvidence');
const {createDownloadUrl}=require('../services/r2.service');
const {downloadEvidence}=require('./evidence');
const {enabled,sanitizeResult,VERSION}=require('./contract');
const documents=require('../document-ai/background');
const recovery=require('./recovery');
const health=require('../config/operationalHealth');
const NAME='tabibi-verification-ai-v1';
const MAX_ATTEMPTS=3, LEASE_MS=10*60*1000, MAX_AGE_MS=24*60*60*1000;
const scope={status:'pending','ai.consentVersion':VERSION};
const due=now=>({...scope,'ai.consentAt':{$gt:new Date(now.getTime()-MAX_AGE_MS),$lte:now},$or:[{'ai.state':'queued','ai.nextAttemptAt':{$lte:now}},{'ai.state':'processing','ai.leaseUntil':{$lte:now}}]});
function config(){
 const secret=process.env.VERIFICATION_AI_SECRET||'';
 const endpoint=new URL(process.env.VERIFICATION_AI_URL||'http://127.0.0.1:8002');
 if(!enabled()||secret.length<32||!process.env.VERIFICATION_REDIS_URL)throw Error('Verification AI configuration missing');
 if(endpoint.username||endpoint.password||endpoint.search||endpoint.hash||!(endpoint.protocol==='https:'||(endpoint.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(endpoint.hostname))))throw Error('Invalid AI endpoint');
 return {secret,endpoint:new URL('/v1/identity',endpoint)};
}
async function processRow(id,cfg,kind='patient'){
 const provider=kind==='provider';
 if(provider&&!providerPolicy.enabled())return;
 const Verification=provider?ProviderVerification:PatientVerification;
 const now=new Date(), lease=randomUUID();
 const row=await Verification.findOneAndUpdate({_id:id,...due(now),'ai.attempts':{$lt:MAX_ATTEMPTS}},{$set:{'ai.state':'processing','ai.lease':lease,'ai.leaseUntil':new Date(now.getTime()+LEASE_MS)},$inc:{'ai.attempts':1}},{returnDocument:'after',timestamps:false}).lean();
 if(!row)return;
 const guard=()=>({_id:row._id,...scope,...recovery.liveLease(lease,MAX_AGE_MS,new Date(),'ai.')});
 try{
  const load=(key,digest)=>downloadEvidence(key,digest,{sign:createDownloadUrl});
  if(![1,2].includes(row.evidenceVersion)||!row.identitySnapshot?.fullName||(!provider&&!row.identitySnapshot?.dateOfBirth))throw Error('Unsupported evidence');
  if(provider&&(!providerPolicy.enabled()||!await currentEvidence(row)))throw Error('Stale provider evidence');
  const front=await load(row.idDocumentKey,row.idDocumentSha256);
  const selfie=await load(row.selfieKey,row.selfieSha256);
  const back=row.evidenceVersion===2?await load(row.idBackDocumentKey,row.idBackDocumentSha256):undefined;
  // A reviewer can finish while work is pending; do not begin new inference after a decision.
  if(!await Verification.exists(guard()))return;
  if(provider&&(!providerPolicy.enabled()||!await currentEvidence(row)))throw Error('Stale provider evidence');
  const res=await fetch(cfg.endpoint,{method:'POST',headers:{authorization:`Bearer ${cfg.secret}`,'content-type':'application/json'},body:JSON.stringify({front,selfie,back,fullName:row.identitySnapshot.fullName,birthDate:provider?'':new Date(row.identitySnapshot.dateOfBirth).toISOString().slice(0,10)}),redirect:'error',signal:AbortSignal.timeout(240000)});
  if(recovery.isBusy(res)){
   await res.body?.cancel().catch(()=>{});
   return await Verification.updateOne(guard(),recovery.busyUpdate(new Date(),'ai.'),{timestamps:false});
  }
  const raw=await recovery.readJson(res,16384);
  // Provider profile has no canonical DOB; never treat a self-declared value as verified.
  if(provider){if(!providerPolicy.enabled()||!await currentEvidence(row))throw Error('Stale provider evidence');if(raw.checks)raw.checks.birth_match='not_checked';}
  const result=sanitizeResult(raw,row.evidenceVersion===2);
  await Verification.updateOne(guard(),{$set:{'ai.state':'completed','ai.result':result,'ai.finishedAt':new Date()},$unset:{'ai.lease':1,'ai.leaseUntil':1,'ai.nextAttemptAt':1}},{timestamps:false});
 }catch{
  const last=row.ai.attempts>=MAX_ATTEMPTS;
  await Verification.updateOne(guard(),{$set:last?{'ai.state':'unavailable','ai.finishedAt':new Date()}:{'ai.state':'queued','ai.nextAttemptAt':new Date(Date.now()+30000*row.ai.attempts)},$unset:{'ai.lease':1,'ai.leaseUntil':1}},{timestamps:false});
 }
}
async function main(){
 const cfg=config();
 const healthConfig=health.workerHealthConfig(process.env.VERIFICATION_WORKER_HEALTH_PORT,process.env.VERIFICATION_WORKER_HEALTH_HOST);
 await mongoose.connect(process.env.MONGO_URI,{dbName:process.env.MONGO_DB_NAME||'tabibi_go',maxPoolSize:4,serverSelectionTimeoutMS:10000,socketTimeoutMS:30000});
 const producer=new Redis(process.env.VERIFICATION_REDIS_URL,{maxRetriesPerRequest:1,enableOfflineQueue:false,commandTimeout:5000});
 const consumer=new Redis(process.env.VERIFICATION_REDIS_URL,{maxRetriesPerRequest:null});
 producer.on('error',()=>{});consumer.on('error',()=>{});
 const queue=new Queue(NAME,{connection:producer});
 const worker=new Worker(NAME,job=>{const kind=job.data.kind||'patient';if(kind==='document')return documents.processDocument(job.data.id,cfg);if(!['patient','provider'].includes(kind))return;return processRow(job.data.id,cfg,kind);},{connection:consumer,concurrency:1});
 worker.on('error',()=>console.error('Verification queue error'));
 let running=true,timer,cycle,lastPurge=0,round=0;
 const dispatch=health.cycleMonitor({staleMs:120000});
 const healthServer=await health.startWorkerHealth(healthConfig,{database:()=>health.mongoReady(mongoose.connection),producerRedis:()=>health.redisReady(producer),consumerRedis:()=>health.workerReady(worker),dispatch:()=>dispatch.ready()});
 async function scan(){
  try{
   const now=new Date();
   if(now.getTime()-lastPurge>=3600000){
    try { await require("./privacy").purge(now); lastPurge=now.getTime(); } catch { console.error("Advisory retention cleanup unavailable"); lastPurge=now.getTime(); }
   }
   const lanes=[];
   for(const [kind,Verification] of [['patient',PatientVerification],...(providerPolicy.enabled()?[['provider',ProviderVerification]]:[])]){
   // Do not process stale opt-ins when the worker returns after a long outage.
   await Verification.updateMany({...scope,'ai.consentAt':{$lte:new Date(now.getTime()-MAX_AGE_MS)},'ai.state':{$in:['queued','processing']}},{$set:{'ai.state':'unavailable','ai.finishedAt':now},$unset:{'ai.lease':1,'ai.leaseUntil':1}},{timestamps:false});
   // Recover exhausted leases even if a worker died or Redis lost its queue.
   await Verification.updateMany({...due(now),'ai.attempts':{$gte:MAX_ATTEMPTS}},{$set:{'ai.state':'unavailable','ai.finishedAt':now},$unset:{'ai.lease':1,'ai.leaseUntil':1}},{timestamps:false});
   lanes.push({kind,find:limit=>Verification.find({...due(now),'ai.attempts':{$lt:MAX_ATTEMPTS}}).select('_id').sort({submittedAt:1,_id:1}).limit(limit).lean()});
   }
   const documentLane=await documents.prepareDispatch(now);
   if(documentLane)lanes.push(documentLane);
   if(running){await recovery.deliver(queue,lanes,round++);dispatch.success();}
  }catch{dispatch.failure();console.error('Verification dispatch unavailable');}
  finally{if(running)timer=setTimeout(()=>{cycle=scan();},recovery.SCAN_INTERVAL_MS);}
 }
 cycle=scan();console.log('Verification advisory worker ready');
 async function stop(){
  if(!running)return;
  running=false;dispatch.stop();health.closeWorkerHealth(healthServer);clearTimeout(timer);
  // Stop fetching immediately. If native inference or a dependency is hung, a
  // supervisor can restart us; Mongo leases and the age/attempt guards recover work.
  const deadline=setTimeout(()=>{console.error('Verification worker shutdown deadline');process.exit(1);},270000);
  try{await Promise.all([cycle,worker.close()]);await queue.close();producer.disconnect();consumer.disconnect();await mongoose.disconnect();}
  catch{console.error('Verification worker shutdown failed');process.exitCode=1;producer.disconnect();consumer.disconnect();await mongoose.disconnect().catch(()=>{});}
  finally{clearTimeout(deadline);}
 }
 process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
if(require.main===module)main().catch(()=>{console.error('Verification worker startup failed');process.exit(1);});
