'use strict';
// Explicit opt-in to disposable loopback MongoDB ONLY. Synthetic records are
// retained in a randomly named fixture DB; no production config or data read.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {createRequire}=require('node:module');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),api=path.join(root,'apps/client/api');
const opted=process.env.TABIBI_LOCAL_MULTI_REPLICA_TEST==='1';
test('real loopback replica-set: two timer processes and two outbox connections',{skip:!opted,timeout:90000},async()=>{
 assert.notEqual(process.env.NODE_ENV,'production');
 for(const dir of [root,api])for(const name of ['.env','.env.local','.env.production','.env.test','.env.development','.env.production.local','.env.test.local','.env.development.local'])assert.ok(!fs.existsSync(path.join(dir,name)),'Use a clean test copy without .env files');
 const port=process.env.TABIBI_TEST_MONGO_PORT,repl=process.env.TABIBI_TEST_REPLICA_SET||'rs0';
 assert.match(port||'',/^[0-9]{1,5}$/);assert.ok(+port>0&&+port<=65535);assert.match(repl,/^[A-Za-z0-9_-]{1,40}$/);
 const uri=`mongodb://127.0.0.1:${port}/?replicaSet=${repl}&directConnection=true`;
 const name='tabibi_multi_replica_test_'+randomUUID().replaceAll('-','');
 const req=createRequire(path.join(api,'package.json')),{mongo:{MongoClient,ObjectId}}=req('mongoose');
 const lease=req('./src/community/outbox-lease');const clients=[1,2].map(()=>new MongoClient(uri,{serverSelectionTimeoutMS:5000}));
 try{
  await Promise.all(clients.map(c=>c.connect()));const db=clients[0].db(name),db2=clients[1].db(name);
  const hello=await db.admin().command({hello:1});assert.equal(hello.setName,repl);assert.equal(hello.isWritablePrimary,true);assert.equal((await db.listCollections().toArray()).length,0);
  const now=new Date(),patientUserId=new ObjectId(),providerUserId=new ObjectId(),targetProviderId=new ObjectId();
  const reminderId=new ObjectId(),expiredId=new ObjectId(),bookingId=new ObjectId();
  const base={type:'direct',status:'open',patientUserId,targetProviderId,providerResponse:{action:null},assignedOfferId:null,assignedBookingId:null,updatedAt:now,createdAt:now};
  await db.collection('providerprofiles').insertOne({_id:targetProviderId,userId:providerUserId});
  await db.collection('Patient_Requests').insertMany([{...base,_id:reminderId,expiresAt:new Date(+now+20*60000)},{...base,_id:expiredId,expiresAt:new Date(+now-60000)}]);
  await db.collection('offers').insertOne({requestId:expiredId,status:'sent'});
  await db.collection('bookings').insertOne({_id:bookingId,patientUserId,providerUserId,status:'pending_payment',scheduledAt:new Date(+now-60000),statusHistory:[]});
  await db.collection('notifications').createIndex({eventKey:1},{unique:true,partialFilterExpression:{eventKey:{$type:'string'}}});
  const script=`(async()=>{const m=require('mongoose');try{await m.connect(process.argv[1],{dbName:process.argv[2],serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});const r=await require('./src/services/requestTimers.service').tick(new Date(process.argv[3]));console.log(JSON.stringify(r));}finally{await m.disconnect();}})().catch(e=>{console.error(e.code||e.name);process.exitCode=1;})`;
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(?:MONGO|REDIS|R2_|AWS_|JWT_|SMTP|SECRET|TOKEN|PASSWORD|GOOGLE_CLIENT|CLAMD|NODE_OPTIONS)/i.test(k)));env.NODE_ENV='test';
  const child=()=>promisify(execFile)(process.execPath,['-e',script,uri,name,now.toISOString()],{cwd:api,env,timeout:45000});
  const outputs=(await Promise.all([child(),child()])).map(x=>JSON.parse(x.stdout.trim()));
  for(const field of ['reminded','expired','cancelledBookings'])assert.equal(outputs.reduce((n,x)=>n+x[field],0),1,field);
  assert.equal(await db.collection('notifications').countDocuments(),6);assert.equal((await db.collection('offers').findOne({requestId:expiredId})).status,'closed');assert.equal((await db.collection('bookings').findOne({_id:bookingId})).statusHistory.length,1);
  const c1=db.collection('community_outbox'),c2=db2.collection('community_outbox');await c1.insertOne({eventKey:'fixture',nextAttempt:new Date(0),attempts:0});
  const claims=await Promise.all([lease.claim(c1),lease.claim(c2)]);assert.equal(claims.filter(Boolean).length,1);const old=claims.find(Boolean);
  await c1.updateOne({_id:old._id},{$set:{leaseUntil:new Date(0)}});const fresh=await lease.claim(c2);assert.notEqual(fresh.lease,old.lease);
  assert.equal((await lease.finish(c1,old)).modifiedCount,0);assert.equal((await lease.retry(c1,old)).modifiedCount,0);assert.equal((await lease.finish(c2,fresh)).modifiedCount,1);assert.equal(await lease.claim(c1),null);
 }finally{await Promise.allSettled(clients.map(c=>c.close()));}
});
