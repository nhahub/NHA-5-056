const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { scanStream, scanEvidence } = require('../src/utils/evidenceScanner');
const replay = require('../src/utils/internalReplayStore');
const { verifyInternalService } = require('../src/middleware/internalAuth.middleware');
async function daemon(reply, action) {
 const server = net.createServer(socket => { let received = Buffer.alloc(0); socket.on('data', chunk => { received = Buffer.concat([received, chunk]); if (received.length >= 20) { if (reply) socket.write(reply); } }); });
 await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
 try { return await action({host:'127.0.0.1',port:server.address().port,timeoutMs:150}); } finally { await new Promise(resolve => server.close(resolve)); }
}
test('scanner only accepts a complete clean response; rejects detection, error and timeout', async()=>{
 const file=Buffer.from('synthetic evidence');
 await daemon('stream: OK\0', async cfg=>assert.equal(await scanStream(file,cfg),'clean'));
 await daemon('stream: Synthetic FOUND\0',cfg=>assert.rejects(scanStream(file,cfg),{code:'EVIDENCE_UNSAFE'}));
 await daemon('stream: scan ERROR\0',cfg=>assert.rejects(scanStream(file,cfg),{code:'EVIDENCE_SCAN_UNAVAILABLE'}));
 await daemon(null,cfg=>assert.rejects(scanStream(file,cfg),{code:'EVIDENCE_SCAN_UNAVAILABLE'}));
});
test('production evidence upload fails closed without scanner; dev can use isolated bypass',async()=>{
 const saved={...process.env};try{delete process.env.EVIDENCE_CLAMD_HOST;delete process.env.EVIDENCE_SCAN_REQUIRED;process.env.NODE_ENV='production';await assert.rejects(scanEvidence(Buffer.from('test')),{code:'EVIDENCE_SCAN_UNAVAILABLE'});process.env.NODE_ENV='test';assert.deepEqual(await scanEvidence(Buffer.from('test')),{scanned:false});}finally{for(const k of ['NODE_ENV','EVIDENCE_CLAMD_HOST','EVIDENCE_SCAN_REQUIRED']) saved[k]===undefined?delete process.env[k]:process.env[k]=saved[k];}
});
test('atomic shared nonce reservation uses SET NX PX and rejects duplicate across callers',async()=>{
 const seen=new Set();const redis={set:async(key,value,px,ttl,nx)=>{assert.equal(px,'PX');assert.equal(nx,'NX');assert.equal(ttl,1000);if(seen.has(key))return null;seen.add(key);return 'OK';}};
 assert.deepEqual(await Promise.all([replay.reserveWith(redis,'one',2000,1000),replay.reserveWith(redis,'one',2000,1000)]),[true,false]);
 assert.equal(await replay.reserveWith(redis,'expired',1000,1000),false);
});
test('production internal auth refuses missing shared store and never accepts raw API key',async()=>{
 const names=['NODE_ENV','INTERNAL_SERVICE_SECRET','INTERNAL_REPLAY_REDIS_URL','INTERNAL_API_KEY','ALLOW_INSECURE_INTERNAL_API_KEY'];const old=Object.fromEntries(names.map(n=>[n,process.env[n]]));
 try{Object.assign(process.env,{NODE_ENV:'production',INTERNAL_SERVICE_SECRET:'synthetic-test-secret',INTERNAL_API_KEY:'test',ALLOW_INSECURE_INTERNAL_API_KEY:'true'});delete process.env.INTERNAL_REPLAY_REDIS_URL;
 const timestamp=String(Date.now()),nonce=crypto.randomUUID(),url='/api/internal/reviews/applications',admin='test-staff',caller='admin-backend';const sig=crypto.createHmac('sha256',process.env.INTERNAL_SERVICE_SECRET).update(`GET:${url}:${timestamp}:${nonce}:${caller}:${admin}:`).digest('hex');
 async function run(headers){let status=200,allowed=false;await verifyInternalService({headers,method:'GET',originalUrl:url,body:{}},{status(n){status=n;return this},json(){return this}},()=>{allowed=true});return {status,allowed};}
 assert.deepEqual(await run({'x-admin-id':admin,'x-internal-api-key':'test'}),{status:403,allowed:false});
 assert.deepEqual(await run({'x-admin-id':admin,'x-internal-signature':sig,'x-internal-timestamp':timestamp,'x-internal-nonce':nonce}),{status:503,allowed:false});
 }finally{for(const n of names)old[n]===undefined?delete process.env[n]:process.env[n]=old[n];}
});
test('all three legacy routes terminate at the retirement handler; reads remain mounted',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../src/routes/internalReview.routes.js'),'utf8');
 for(const route of ['/documents/:documentId/review','/providers/:providerId/verification/:stageName','/applications/:applicationId/decide'])assert.ok(source.includes(`router.patch("${route}", retired)`));
 assert.match(source,/GENERAL_REVIEW_RETIRED/);assert.match(source,/router.get\("\/applications"/);assert.match(source,/router.use\(verifyInternalService\)/);
});
