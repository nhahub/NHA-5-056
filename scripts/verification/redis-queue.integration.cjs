'use strict';
// Real BullMQ + Redis integration against a disposable loopback Redis instance.
// Never uses the project's queue name, .env, credentials, FLUSHDB or FLUSHALL.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createRequire}=require('node:module');
const {existsSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const req=createRequire(path.join(root,'apps/client/api/package.json'));
const opted=process.env.TABIBI_LOCAL_REDIS_TEST==='1';
function localPort(raw){
 if(!/^[0-9]{1,5}$/.test(raw||'')||Number(raw)<1||Number(raw)>65535)throw Error('Specify a disposable loopback Redis port');
 return Number(raw);
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(predicate,ms=15000){
 const deadline=Date.now()+ms;
 while(Date.now()<deadline){if(await predicate())return;await delay(100);}
 throw Error('Queue completion deadline exceeded');
}
test('real Redis: bounded fair dispatch, duplicate IDs, worker recovery and cleanup',{skip:!opted,timeout:60000},async()=>{
 assert.notEqual(process.env.NODE_ENV,'production');
 assert.ok(!existsSync(path.join(root,'apps/client/api/.env')),'Use a clean test copy');
 const port=localPort(process.env.TABIBI_TEST_REDIS_PORT);
 const Redis=req('ioredis'),{Queue,Worker}=req('bullmq');
 const recovery=req('./src/verification-ai/recovery');
 const connection={host:'127.0.0.1',port,connectTimeout:3000,maxRetriesPerRequest:null,enableOfflineQueue:true,retryStrategy:()=>null};
 const prefix='tabibi-live-test-'+randomUUID(),name='verification-test';
 const probe=new Redis({...connection,maxRetriesPerRequest:1,commandTimeout:4000,lazyConnect:true});probe.on('error',()=>{});
 let queue,worker,ownsQueue=false;
 try{
  await probe.connect();assert.equal(await probe.ping(),'PONG');
  assert.deepEqual(await probe.config('GET','maxmemory-policy'),['maxmemory-policy','noeviction'],'Dedicated queue Redis must use noeviction');
  assert.equal(await probe.exists(`${prefix}:${name}:id`),0);
  queue=new Queue(name,{connection,prefix});queue.on('error',()=>{});await queue.waitUntilReady();ownsQueue=true;
  const lanes=['patient','provider','document'].map(kind=>({kind,find:async limit=>Array.from({length:limit},(_,i)=>({_id:`synthetic-${i}`}))}));
  assert.equal(await recovery.deliver(queue,lanes,0),12);
  assert.equal(await queue.getWaitingCount(),12);
  assert.equal(await recovery.deliver(queue,lanes,1),0);
  const jobs=await queue.getWaiting();
  for(const kind of ['patient','provider','document'])assert.equal(jobs.filter(j=>j.data.kind===kind).length,4);
  for(const job of jobs)assert.deepEqual(Object.keys(job.data).sort(),['id','kind']);
  // BullMQ duplicate add must not create a second outstanding job.
  await queue.add(jobs[0].name,jobs[0].data,{jobId:jobs[0].id,removeOnComplete:true});
  assert.equal(await queue.getWaitingCount(),12);
  const processed=new Set();
  const failedOnce=new Set();
  // A synthetic retry job independently checks Redis/BullMQ retry behavior.
  await queue.add('retry-fixture',{id:'retry-fixture',kind:'patient'},{jobId:'retry-fixture',attempts:2,backoff:{type:'fixed',delay:100},removeOnComplete:true,removeOnFail:false});
  worker=new Worker(name,async job=>{
   if(job.id==='retry-fixture'&&!failedOnce.has(job.id)){failedOnce.add(job.id);throw Error('synthetic transient failure');}
   assert.ok(!processed.has(job.id),'unexpected duplicate successful handling');processed.add(job.id);
  },{connection,prefix,concurrency:1});worker.on('error',()=>{});await worker.waitUntilReady();
  await until(async()=>processed.size===13&&await queue.getActiveCount()===0&&await queue.getWaitingCount()===0&&await queue.getDelayedCount()===0);
  assert.equal(failedOnce.size,1);assert.equal(await queue.getFailedCount(),0);
 }finally{
  try{if(worker)await worker.close(true);if(queue&&ownsQueue)await queue.obliterate({force:true});}
  finally{try{if(queue)await queue.close();}finally{probe.disconnect();}}
 }
});
module.exports={localPort};
