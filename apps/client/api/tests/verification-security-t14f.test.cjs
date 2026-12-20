const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { signLegacyUrl, verifyLegacyPath, TTL } = require('../src/utils/legacyAccess');
const { resolvePrivateLocalFile, resolveDocumentLocalFile } = require('../src/utils/privateLocalFile');
const secret = 'synthetic-only-'.repeat(3), origin='https://client.example.test', owner='a'.repeat(24), other='b'.repeat(24), name=`1700000000000-${'c'.repeat(32)}.pdf`, pathname=`/uploads/${owner}/${name}`, now=1700000000;
const options={origin,secret,now};
test('legacy link is bound to exact configured origin, owner, filename and short expiry',()=>{
 const url=new URL(signLegacyUrl(origin+pathname,options)); const exp=url.searchParams.get('exp'),sig=url.searchParams.get('sig');
 assert.equal(Number(exp),now+TTL); assert.equal(verifyLegacyPath(pathname,exp,sig,{secret,now}),true);
 for(const [p,e,s,k,t] of [[pathname.replace(owner,other),exp,sig,secret,now],[pathname,exp,'0'.repeat(64),secret,now],[pathname,exp,sig,'wrong'.repeat(8),now],[pathname,exp,sig,secret,now+TTL],[pathname,String(now+TTL+1),sig,secret,now],[pathname,[exp],sig,secret,now]]) assert.equal(verifyLegacyPath(p,e,s,{secret:k,now:t}),false);
});
test('legacy signer fails closed for arbitrary hosts, traversal, non-file paths, short or missing secret',()=>{
 for(const ref of ['https://evil.example'+pathname,origin+'/uploads/../etc/passwd',origin+pathname+'?x=1',origin+pathname+'#fragment',origin+'/uploads/'+owner+'/malicious.html',origin+pathname.replace(owner,'%2e%2e')]) assert.throws(()=>signLegacyUrl(ref,options));
 assert.throws(()=>signLegacyUrl(origin+pathname,{...options,secret:'short'}));
});
test('legacy file resolver allows only safe owned regular files, not cross-owner, traversal or links',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'tabibi-private-'));try{
  await fs.mkdir(path.join(root,owner));await fs.mkdir(path.join(root,other));const file=path.join(root,owner,name);await fs.writeFile(file,'synthetic');
  assert.deepEqual(await resolvePrivateLocalFile(owner,name,root),{filePath:file,mimeType:'application/pdf'});
  assert.equal((await resolveDocumentLocalFile({userId:owner,storedFileName:name,storageKey:file},root)).filePath,file);
  await assert.rejects(resolvePrivateLocalFile(other,name,root),{statusCode:404});
  await assert.rejects(resolvePrivateLocalFile(owner,'../'+name,root),{statusCode:404});
  await assert.rejects(resolveDocumentLocalFile({userId:other,storedFileName:name,storageKey:file},root),{statusCode:404});
  await fs.symlink(file,path.join(root,other,name));await assert.rejects(resolvePrivateLocalFile(other,name,root),{statusCode:404});
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('internal authentication never reserves a nonce before verifying the signature',()=>{
 const {verifyInternalService,usedNonceCache}=require('../src/middleware/internalAuth.middleware');const old=process.env.INTERNAL_SERVICE_SECRET;process.env.INTERNAL_SERVICE_SECRET=secret;
 const ts=String(Date.now()),nonce=crypto.randomUUID(),url='/api/internal/reviews/applications',caller='admin-backend',admin='synthetic';
 const signature=crypto.createHmac('sha256',secret).update(`GET:${url}:${ts}:${nonce}:${caller}:${admin}:`).digest('hex');
 const run=(sig,t=ts)=>{let status=200,allowed=false;verifyInternalService({headers:{'x-admin-id':admin,'x-internal-caller':caller,'x-internal-nonce':nonce,'x-internal-timestamp':t,'x-internal-signature':sig},method:'GET',originalUrl:url,body:{}},{status(n){status=n;return this},json(){return this}},()=>{allowed=true});return {status,allowed};};
 try{assert.equal(run('0'.repeat(64)).status,401);assert.equal(usedNonceCache.has(nonce),false);assert.equal(run(signature,ts+'junk').status,401);assert.equal(run(signature).allowed,true);assert.equal(run(signature).status,401);}finally{usedNonceCache.delete(nonce);if(old===undefined)delete process.env.INTERNAL_SERVICE_SECRET;else process.env.INTERNAL_SERVICE_SECRET=old;}
});
test('direct evidence upload retired; secure proxy uses same server-owned evidence write',async()=>{
 const Module=require('node:module');const target=path.resolve(__dirname,'../src/services/documentUpload.service.js');const m=new Module(target,module);m.filename=target;m.paths=module.paths;let calls=[];
 m.require=id=>({'./document.service':{saveUserDocumentToR2:async(u,o)=>{calls.push([u,o]);return {_id:'saved'};}},'./providerDocument.service':{syncProviderDocumentsForUser:async u=>calls.push(u)},'../config/r2':{isR2Configured:()=>true},'../utils/httpError':require('../src/utils/httpError')}[id]);m._compile(await fs.readFile(target,'utf8'),target);
 const svc=m.exports,u={role:'provider',_id:owner};await assert.rejects(svc.initiateDocumentUpload(u),{statusCode:410});await assert.rejects(svc.completeDocumentUpload(u),{statusCode:410});await assert.rejects(svc.completeDocumentUpload({role:'patient'}),{statusCode:400});assert.equal(calls.length,0);
 const file={buffer:Buffer.from('synthetic')};await assert.rejects(svc.proxyDocumentUpload(u,{file,catalogId:'wrong'}),{statusCode:400});assert.equal((await svc.proxyDocumentUpload(u,{file,documentType:'license',advisoryConsent:true,missingOnly:true}))._id,'saved');assert.deepEqual(calls[0][1],{file,documentType:'license',replaceDocumentId:null,expiresAt:null,advisoryConsent:true,missingOnly:true});assert.equal(calls.length,1);
});
test('source contracts: static evidence serving is absent, legacy bridge copies match',async()=>{
 const app=await fs.readFile(path.join(__dirname,'../src/app.js'),'utf8');assert.doesNotMatch(app,/express\.static\(/);assert.match(app,/legacyPrivateFiles\.routes/);
 const a=await fs.readFile(path.join(__dirname,'../src/utils/legacyAccess.js'),'utf8');const b=await fs.readFile(path.join(__dirname,'../../../admin/api/src/utils/legacyAccess.js'),'utf8');assert.equal(a,b);
});
