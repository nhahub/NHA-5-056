const fs=require('node:fs/promises');const path=require('node:path');const os=require('node:os');
const {S3Client,PutObjectCommand,DeleteObjectCommand}=require('@aws-sdk/client-s3');
const {Queue}=require('bullmq');const {optimizeImage,imageKeys}=require('./image-transform');let queue;
const stage=()=>path.resolve(process.env.COMMUNITY_MEDIA_STAGE||path.join(os.tmpdir(),'tabibi-community-stage'));
const queueName='tabibi-community-media';
function queueConnection(producer=false){const Redis=require('ioredis');if(!process.env.COMMUNITY_QUEUE_REDIS_URL)throw Error('Queue Redis not configured');return new Redis(process.env.COMMUNITY_QUEUE_REDIS_URL,{maxRetriesPerRequest:producer?1:null,enableOfflineQueue:!producer,connectTimeout:3000,...(producer?{commandTimeout:5000}:{})});}
function getQueue(){if(queue)return queue;queue=new Queue(queueName,{connection:queueConnection(true),defaultJobOptions:{attempts:3,backoff:{type:'exponential',delay:2000},removeOnComplete:100,removeOnFail:100}});queue.on('error',()=>{});return queue;}
const admission=require('./media-admission');
function s3(){const {endpoint,accessKeyId,secretAccessKey,bucket}=admission.config();return {client:new S3Client({region:'auto',endpoint,credentials:{accessKeyId,secretAccessKey}}),bucket};}
async function processImage(uploadId,store){
 const upload=await store.Upload.findById(uploadId);
 if(!upload||upload.status!=='pending'||upload.expiresAt<=new Date())return;
 const file=path.join(stage(),String(upload._id));
 const {key,thumbKey,feedKey}=imageKeys(String(upload._id),upload.key);
 const reserved=await store.Upload.updateOne({_id:upload._id,status:'pending'},{$set:{key,thumbKey,feedKey}});if(!reserved.matchedCount)return;
 const {client,bucket}=s3();let bytes=0,width,height;
 try{for await(const {size,data,info} of optimizeImage(file)){
   const objectKey=size===1600?key:size===768?feedKey:thumbKey;
   if(size===1600){width=info.width;height=info.height;}bytes+=data.length;
   await client.send(new PutObjectCommand({Bucket:bucket,Key:objectKey,Body:data,ContentType:'image/webp',CacheControl:'public,max-age=60'}));
 }
 const updated=await store.Upload.updateOne({_id:upload._id,status:'pending',expiresAt:{$gt:new Date()}},{$set:{status:'ready',key,thumbKey,feedKey,width,height,bytes}});
 if(!updated.modifiedCount)for(const objectKey of [key,thumbKey,feedKey])await client.send(new DeleteObjectCommand({Bucket:bucket,Key:objectKey}));
 await fs.unlink(file).catch(()=>{});
 }finally{client.destroy();}
}
async function removeImage(key){const {client,bucket}=s3();try{await client.send(new DeleteObjectCommand({Bucket:bucket,Key:key}));}finally{client.destroy();}}
function url(key){return `${String(process.env.COMMUNITY_R2_PUBLIC_URL||'').replace(/\/$/,'')}/${key}`;}
module.exports={stage,getQueue,queueConnection,queueName,processImage,removeImage,url,validateAdmission:file=>admission.validateAdmission(file,stage())};
