'use strict';
// Read-only diagnostics. Uses ONLY Community variables from the existing Client API .env.
// Does not connect to Main MongoDB, create collections, publish posts, send notifications or modify Redis/R2.
const path=require('node:path');
require('dotenv').config({path:path.join(__dirname,'../.env'),quiet:true});
const required=['COMMUNITY_MONGODB_URI','COMMUNITY_REDIS_URL','COMMUNITY_QUEUE_REDIS_URL','COMMUNITY_R2_ENDPOINT','COMMUNITY_R2_BUCKET','COMMUNITY_R2_ACCESS_KEY_ID','COMMUNITY_R2_SECRET_ACCESS_KEY','COMMUNITY_R2_PUBLIC_URL'];
const missing=required.filter(k=>!process.env[k]);if(missing.length){console.error('Missing environment variable names:',missing.join(', '));process.exit(1);}
const mongoose=require('mongoose');const Redis=require('ioredis');const {S3Client,ListObjectsV2Command}=require('@aws-sdk/client-s3');
const results=[];
async function check(name,fn){try{await fn();results.push({name,status:'PASS'});console.log('PASS',name);}catch(e){const reason=e.code||e.name||'Error';results.push({name,status:'FAIL',reason});console.error('FAIL',name,reason);}}
async function redisCheck(url,expected){const client=new Redis(url,{lazyConnect:true,connectTimeout:3000,maxRetriesPerRequest:0,retryStrategy:()=>null,commandTimeout:3000});client.on('error',()=>{});try{await client.connect();if(await client.ping()!=='PONG')throw Error('Redis ping failed');const policy=await client.config('GET','maxmemory-policy');if(!Array.isArray(policy)||policy[1]!==expected){const e=Error('Unexpected eviction policy');e.code='WRONG_EVICTION_POLICY';throw e;}}finally{client.disconnect();}}
(async()=>{
 await check('MongoDB Community ping',async()=>{const c=mongoose.createConnection(process.env.COMMUNITY_MONGODB_URI,{dbName:process.env.COMMUNITY_DB_NAME||'tabibi_go_community',serverSelectionTimeoutMS:7000,maxPoolSize:1,autoIndex:false});try{await c.asPromise();await c.db.command({ping:1});}finally{await c.close().catch(()=>{});}});
 await check('Redis Cache ping + allkeys-lru',()=>redisCheck(process.env.COMMUNITY_REDIS_URL,'allkeys-lru'));
 await check('Redis Queue ping + noeviction',()=>redisCheck(process.env.COMMUNITY_QUEUE_REDIS_URL,'noeviction'));
 await check('Redis Cache and Queue distinct URLs',async()=>{const a=new URL(process.env.COMMUNITY_REDIS_URL),b=new URL(process.env.COMMUNITY_QUEUE_REDIS_URL);if(a.hostname===b.hostname&&(a.port||'6379')===(b.port||'6379'))throw Object.assign(Error('Use distinct Redis instances, not only distinct databases'),{code:'SHARED_REDIS_INSTANCE'});});
 await check('Redis Rate ping + noeviction + distinct from cache',async()=>{const url=process.env.COMMUNITY_RATE_REDIS_URL||process.env.COMMUNITY_QUEUE_REDIS_URL;const a=new URL(url),b=new URL(process.env.COMMUNITY_REDIS_URL);if(a.hostname===b.hostname&&(a.port||'6379')===(b.port||'6379'))throw Object.assign(Error('Rate counters must not use cache Redis'),{code:'SHARED_REDIS_INSTANCE'});await redisCheck(url,'noeviction');});
 await check('R2 Community bucket read permission',async()=>{const c=new S3Client({region:'auto',endpoint:process.env.COMMUNITY_R2_ENDPOINT,credentials:{accessKeyId:process.env.COMMUNITY_R2_ACCESS_KEY_ID,secretAccessKey:process.env.COMMUNITY_R2_SECRET_ACCESS_KEY},maxAttempts:1});try{await c.send(new ListObjectsV2Command({Bucket:process.env.COMMUNITY_R2_BUCKET,MaxKeys:1}),{abortSignal:AbortSignal.timeout(10000)});}finally{c.destroy();}});
 await check('Public media URL format',async()=>{const u=new URL(process.env.COMMUNITY_R2_PUBLIC_URL);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Invalid public media URL');});
 console.log(JSON.stringify({results,notes:['Read-only checks; R2 upload/delete, public object delivery, MongoDB transactions, BullMQ jobs and end-to-end behavior still require isolated staging tests.','CONFIG GET may be forbidden by managed Redis; validate policy with your hosting provider.']},null,2));
 process.exitCode=results.some(x=>x.status!=='PASS')?1:0;
})().catch(()=>{console.error('Infrastructure diagnostic could not complete');process.exitCode=1;});
