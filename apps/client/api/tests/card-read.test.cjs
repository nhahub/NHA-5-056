'use strict';
// What the AI reads from ID cards and licences: only exact, checked values pass the API; the
// national ID itself is never stored (last 4 digits + a keyed hash) and never shown back.
const {test}=require('node:test');const assert=require('node:assert/strict');
const preflight=require('../src/document-ai/preflight');
const cardRead=require('../src/utils/cardRead');

const file={mimetype:'image/jpeg',buffer:Buffer.from('synthetic image bytes')};
process.env.VERIFICATION_AI_SECRET='a'.repeat(40);
delete process.env.VERIFICATION_AI_URL;
const ID='29005151334717';  // synthetic: 1990-05-15, male

test('the ID check asks for the card fields and keeps only valid ones',async()=>{
 let sent;
 const fetchImpl=async(url,init)=>{sent=JSON.parse(init.body);return new Response(JSON.stringify({version:'t14d-doc-v2',quality:'pass',ocr:'pass',
  fields:{nationalId:ID,birthDate:'1990-05-15',gender:'male',cardExpiresAt:'2031-02-30',extra:'x'}}),{status:200});};
 const result=await preflight.analyzeIdentityDocument(file,'national_id_front','',{fetchImpl});
 assert.equal(sent.extract,'national_id');
 assert.deepEqual(result.fields,{nationalId:ID,birthDate:'1990-05-15',gender:'male'});  // 30 Feb dropped
});

test('field shapes are strict and only come with a clear photo',()=>{
 const base={version:'t14d-doc-v2',quality:'pass',ocr:'pass'};
 for(const bad of [{nationalId:'1900515133471'},{nationalId:'2900515133471x'},{birthDate:'15/05/1990'},{gender:'m'},{nationalId:42},[ID]])
  assert.equal(preflight.sanitizeIdentity({...base,fields:bad}).fields,undefined,JSON.stringify(bad));
 assert.equal(preflight.sanitizeIdentity({...base,quality:'review',issues:['blurry'],fields:{birthDate:'1990-05-15'}}).fields,undefined);
 assert.equal(preflight.sanitizeIdentity({...base,ocr:'review',fields:{birthDate:'1990-05-15'}}).fields,undefined);
 const doc={version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:null};
 assert.deepEqual(preflight.sanitize({...doc,fields:{documentNumber:'4471/2021',expiresAt:'2028-09-01',nationalId:ID}},[]).fields,{documentNumber:'4471/2021',expiresAt:'2028-09-01'});
 assert.equal(preflight.sanitize({...doc,fields:{documentNumber:'<b>1</b>'}},[]).fields,undefined);
});

test('provider document check asks for document fields',async()=>{
 let sent;
 const fetchImpl=async(url,init)=>{sent=JSON.parse(init.body);return new Response(JSON.stringify({version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:'license',fields:{expiresAt:'2029-01-31'}}),{status:200});};
 const result=await preflight.analyze(file,[{key:'license',labels:['Practice license']}],{fetchImpl});
 assert.equal(sent.extract,'document');
 assert.deepEqual(result.fields,{expiresAt:'2029-01-31'});
});

test('the full number is never stored or shown; the hash needs the secret',()=>{
 delete process.env.NATIONAL_ID_HASH_SECRET;
 const plain=cardRead.storedCardRead({nationalId:ID,birthDate:'1990-05-15',gender:'male'});
 assert.equal(plain.nationalIdLast4,'4717');assert.equal(plain.nationalIdHash,undefined);
 assert.ok(!JSON.stringify(plain).includes(ID));
 process.env.NATIONAL_ID_HASH_SECRET='s'.repeat(40);
 const stored=cardRead.storedCardRead({nationalId:ID,birthDate:'1990-05-15',gender:'male',cardExpiresAt:'2031-05-14'});
 assert.match(stored.nationalIdHash,/^[a-f0-9]{64}$/);
 assert.equal(stored.nationalIdHash,cardRead.nationalIdHash(ID));
 assert.notEqual(stored.nationalIdHash,cardRead.nationalIdHash('29005151334725'));
 assert.ok(!JSON.stringify(stored).includes(ID));
 assert.deepEqual(cardRead.publicCardRead(stored),{birthDate:'1990-05-15',gender:'male',nationalIdLast4:'4717',cardExpiresAt:'2031-05-14'});
 assert.equal(cardRead.storedCardRead(null),undefined);
 assert.equal(cardRead.publicCardRead(undefined),undefined);
 process.env.NATIONAL_ID_HASH_SECRET='short';
 assert.equal(cardRead.nationalIdHash(ID),null);
 delete process.env.NATIONAL_ID_HASH_SECRET;
});

test('the stored shape fits the document model',async()=>{
 const {UserDocument}=require('../src/models/UserDocument');
 process.env.NATIONAL_ID_HASH_SECRET='s'.repeat(40);
 const doc=new UserDocument({cardRead:cardRead.storedCardRead({nationalId:ID,birthDate:'1990-05-15',gender:'male'})});
 const errors=doc.validateSync()?.errors||{};
 assert.deepEqual(Object.keys(errors).filter(k=>k.startsWith('cardRead')),[]);
 assert.equal(doc.cardRead.nationalIdLast4,'4717');
 delete process.env.NATIONAL_ID_HASH_SECRET;
});
