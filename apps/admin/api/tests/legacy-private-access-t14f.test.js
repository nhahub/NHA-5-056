const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Module=require('node:module');
const path=require('node:path');
const contract=require('../src/utils/legacyAccess');
const file=path.resolve(__dirname,'../src/services/r2.service.js');
const m=new Module(file,module);m.filename=file;m.paths=module.paths;
m.require=id=>id==='../config/r2'?{R2_CONFIG:{}}:id==='../utils/legacyAccess'?contract:require(id);
m._compile(fs.readFileSync(file,'utf8'),file);
const ref='https://client.example.test/uploads/'+'a'.repeat(24)+'/1700000000000-'+'b'.repeat(32)+'.jpg';
test('admin legacy file link is signed only with exact trusted configuration; other external URLs unchanged',async()=>{
 const keys=['LEGACY_DOCUMENT_ORIGIN','LEGACY_DOCUMENT_ACCESS_SECRET','NODE_ENV'];const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
 try{
  delete process.env.LEGACY_DOCUMENT_ACCESS_SECRET;await assert.rejects(m.exports.resolveDocumentUrl(ref),{statusCode:503});
  process.env.LEGACY_DOCUMENT_ORIGIN='https://client.example.test';process.env.LEGACY_DOCUMENT_ACCESS_SECRET='synthetic-only-'.repeat(3);process.env.NODE_ENV='production';
  const result=await m.exports.resolveDocumentUrl(ref);assert.equal(result.provider,'legacy-private');assert.equal(result.expiresIn,120);const url=new URL(result.url);
  assert.equal(contract.verifyLegacyPath(url.pathname,url.searchParams.get('exp'),url.searchParams.get('sig'),{secret:process.env.LEGACY_DOCUMENT_ACCESS_SECRET}),true);
  await assert.rejects(m.exports.resolveDocumentUrl(ref.replace('client.example.test','other.example.test')),{statusCode:503});
  process.env.LEGACY_DOCUMENT_ORIGIN='http://client.example.test';await assert.rejects(m.exports.resolveDocumentUrl(ref.replace('https:','http:')),{statusCode:503});
  assert.equal((await m.exports.resolveDocumentUrl('https://cdn.example.test/legacy/example.jpg')).provider,'external');
 }finally{for(const k of keys){if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];}}
});
