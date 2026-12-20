'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const P=require('../src/community/policy');
const {imageKeys,optimizeImage}=require('../src/community/image-transform');
const sharp=require('sharp');
const uploadId='0123456789abcdef01234567';
const root=path.resolve(__dirname,'../../../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('ObjectId normalization makes differently cased IDs identical',()=>{
 assert.equal(P.id(uploadId.toUpperCase()),uploadId);
 assert.throws(()=>P.id({$ne:null}),{statusCode:400});
});
test('image keys preserve the same object on retry and reject traversal',()=>{
 const first=imageKeys(uploadId);assert.deepEqual(imageKeys(uploadId,first.key),first);
 assert.match(first.thumbKey,/-320\.webp$/);assert.match(first.feedKey,/-768\.webp$/);
 assert.notEqual(imageKeys(uploadId).key,first.key);
 assert.throws(()=>imageKeys(uploadId,'../../private.webp'));
});
test('real Sharp image transform outputs three bounded WebP variants, strips metadata',async()=>{
 const image=await sharp({create:{width:2000,height:1200,channels:3,background:'#228c87'}}).jpeg().withMetadata({orientation:1}).toBuffer();
 const widths=[];for await(const {size,data,info} of optimizeImage(image)){
  const meta=await sharp(data).metadata();widths.push(info.width);assert.equal(meta.format,'webp');assert.equal(info.width,size);assert.ok(info.height<=size);assert.equal(meta.exif,undefined);assert.ok(data.length<=1500000);
 }
 assert.deepEqual(widths,[1600,768,320]);
});
test('real image transform does not enlarge small images',async()=>{
 const image=await sharp({create:{width:100,height:70,channels:4,background:'#ffffff00'}}).png().toBuffer();let variants=0;
 for await(const {data,info} of optimizeImage(image)){assert.equal(info.width,100);assert.equal(info.height,70);assert.equal((await sharp(data).metadata()).hasAlpha,true);variants++;}
 assert.equal(variants,3);
});
test('real image transform rejects non-image and unsupported GIF',async()=>{
 async function drain(input){for await(const _ of optimizeImage(input)){} }
 await assert.rejects(drain(Buffer.from('not an image')));
 await assert.rejects(drain(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')),/Unsupported image/);
});
test('real image transform rejects decompression bombs above pixel limit',async()=>{
 const large=await sharp({create:{width:5000,height:5000,channels:3,background:'#000000'}}).png().toBuffer();
 await assert.rejects(async()=>{for await(const _ of optimizeImage(large)){}},/pixel limit/i);
});
test('static guard: bookmark creation and post moderation fence are in one transaction',()=>{
 const s=read('apps/client/api/src/community/routes.js');const route=s.split("router.put('/posts/:id/save'")[1].split('router.post(')[0];
 assert.match(route,/await tx\(s,async session/);assert.match(route,/upsert:true,session/);assert.match(route,/moderationFence:1/);
});
test('static guard: composer category is explicitly scoped and passed',()=>{
 const s=read('apps/client/web/src/features/community/Community.jsx');assert.match(s,/function Composer\(\{ctx,categories,initialCategory=""\}\)/);assert.match(s,/<Composer ctx=\{ctx\} categories=\{categories\} initialCategory=\{category\}/);
});
test('static guard: search respects provider scope',()=>{
 const s=read('apps/client/api/src/community/routes.js').split("router.get('/search'")[1].split("router.get('/me'")[0];assert.match(s,/f\.providerId=O\(req\.query\.providerId\)/);
});
test('cache outage coalesces concurrent identical reads and recovers after rejection',async()=>{
 const saved=process.env.COMMUNITY_REDIS_URL;delete process.env.COMMUNITY_REDIS_URL;
 const {candidates}=require('../src/community/cache');
 try{let calls=0;const load=async()=>{calls++;await new Promise(r=>setTimeout(r,15));return [['id',1]];};const values=await Promise.all(Array.from({length:12},()=>candidates('offline-unit-test',load)));assert.equal(calls,1);assert.ok(values.every(v=>v[0][0]==='id'));
 await assert.rejects(candidates('failed-load',async()=>{throw Error('db unavailable')}));assert.deepEqual(await candidates('failed-load',async()=>[1]),[1]);}
 finally{if(saved!==undefined)process.env.COMMUNITY_REDIS_URL=saved;}
});
test('cache outage permits public author fallback but rejects unthrottled writes',async()=>{
 const saved=process.env.COMMUNITY_REDIS_URL;delete process.env.COMMUNITY_REDIS_URL;const {authorSummaries,rate}=require('../src/community/cache');
 try{const r=await authorSummaries(['first','second'],async ids=>new Map([[ids[0],{name:'Public specialist',verified:true}]]));assert.equal(r.get('first').verified,true);assert.equal(r.get('second').verified,false);await assert.rejects(rate({userId:uploadId},'like',5,60),{statusCode:503});}
 finally{if(saved!==undefined)process.env.COMMUNITY_REDIS_URL=saved;}
});
