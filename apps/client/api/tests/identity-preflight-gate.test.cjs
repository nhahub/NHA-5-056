'use strict';
// Patient ID photo check before upload: read the AI's answer correctly, stop only on a clear
// problem the patient can fix, tell the app which one, and never block when the AI is unavailable.
const {test}=require('node:test');const assert=require('node:assert/strict');
const path=require('node:path');
const preflight=require('../src/document-ai/preflight');
const {httpError}=require('../src/utils/httpError');

const file={mimetype:'image/jpeg',buffer:Buffer.from('synthetic image bytes')};
const answer=body=>async()=>new Response(JSON.stringify(body),{status:200});
process.env.VERIFICATION_AI_SECRET='a'.repeat(40);
delete process.env.VERIFICATION_AI_URL;

test('the ID check reads the advisory (v2) answer instead of treating every ID as unavailable',async()=>{
 const pass={version:'t14d-doc-v2',quality:'pass',ocr:'pass',suggestedKey:null,nameMatch:'not_checked',issues:[]};
 assert.deepEqual(await preflight.analyzeIdentityDocument(file,'national_id_front','',{fetchImpl:answer(pass)}),{version:'t14d-doc-v2',quality:'pass',ocr:'pass'});
 const blurry={...pass,quality:'review',issues:['blurry','glare','not-a-code',42]};
 assert.deepEqual(await preflight.analyzeIdentityDocument(file,'national_id_front','',{fetchImpl:answer(blurry)}),{version:'t14d-doc-v2',quality:'review',ocr:'pass',issues:['blurry','glare']});
 assert.equal((await preflight.analyzeIdentityDocument(file,'national_id_front','',{fetchImpl:answer({...pass,version:'t14d-doc-v1'})})).quality,'unavailable');
 assert.equal((await preflight.analyzeIdentityDocument(file,'national_id_front','',{fetchImpl:async()=>{throw Error('outage')}})).quality,'unavailable');
});

test('only a clear finding blocks the upload; an unavailable AI never does',()=>{
 assert.deepEqual(preflight.identityProblem({quality:'review',ocr:'pass',issues:['too_dark','x']}),{reason:'photo',issues:['too_dark']});
 assert.deepEqual(preflight.identityProblem({quality:'pass',ocr:'review'}),{reason:'unreadable',issues:[]});
 for(const check of [{quality:'pass',ocr:'pass'},{quality:'unavailable',ocr:'not_checked'},{quality:'pass',ocr:'unavailable'},{quality:'not_checked',ocr:'not_checked'},undefined,null,{}])
  assert.equal(preflight.identityProblem(check),null);
});

test('provider pre-upload results add reasons only when a photo needs retaking',()=>{
 const candidate={key:'license',labels:['Practice license']};
 const good={version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:'license',issues:[]};
 assert.deepEqual(preflight.sanitize(good,[candidate]),{version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:'license'});
 assert.deepEqual(preflight.sanitize({...good,quality:'review',issues:['cut_off','cut_off','<script>']},[candidate]).issues,['cut_off']);
});

test('upload errors tell the app the code and the photo problems',async()=>{
 const servicePath=require.resolve('../src/services/document.service');
 const service=require(servicePath);
 const original=service.saveUserDocumentToR2;
 service.saveUserDocumentToR2=async()=>{throw httpError(400,'The identity photo needs to be retaken.','IDENTITY_DOCUMENT_REJECTED',{issues:['glare']});};
 const controllerPath=require.resolve('../src/controllers/document.controller');
 delete require.cache[controllerPath];
 const {uploadDocument}=require(controllerPath);
 const reply={};const res={status(code){reply.status=code;return this;},json(body){reply.body=body;return this;}};
 const quiet=console.error;console.error=()=>{};
 try{await uploadDocument({body:{documentType:'national_id_front'},file,user:{_id:'u',role:'patient'}},res);}
 finally{console.error=quiet;service.saveUserDocumentToR2=original;delete require.cache[controllerPath];}
 assert.equal(reply.status,400);
 assert.deepEqual(reply.body,{success:false,code:'IDENTITY_DOCUMENT_REJECTED',issues:['glare'],message:'The identity photo needs to be retaken.'});
 // Server errors stay generic.
 service.saveUserDocumentToR2=async()=>{const e=new Error('db down secret');e.code=11000;throw e;};
 const again=require(controllerPath);const r2={};
 console.error=()=>{};
 try{await again.uploadDocument({body:{documentType:'national_id_front'},file,user:{_id:'u',role:'patient'}},{status(c){r2.status=c;return this;},json(b){r2.body=b;return this;}});}
 finally{console.error=quiet;service.saveUserDocumentToR2=original;delete require.cache[controllerPath];}
 assert.deepEqual(r2,{status:500,body:{success:false,message:'Internal server error.'}});
});

test('the patient proxy upload passes the code and the photo problems too',async()=>{
 const servicePath=require.resolve('../src/services/documentUpload.service');
 const service=require(servicePath);const original=service.proxyDocumentUpload;
 service.proxyDocumentUpload=async()=>{throw httpError(400,'The identity photo needs to be retaken.','IDENTITY_DOCUMENT_REJECTED',{issues:['too_far','cut_off']});};
 const controllerPath=require.resolve('../src/controllers/documentUpload.controller');delete require.cache[controllerPath];
 const {proxyUpload}=require(controllerPath);const reply={};const quiet=console.error;console.error=()=>{};
 try{await proxyUpload({body:{documentType:'national_id_front'},file,user:{_id:'u',role:'patient'}},{status(c){reply.status=c;return this;},json(b){reply.body=b;return this;}});}
 finally{console.error=quiet;service.proxyDocumentUpload=original;delete require.cache[controllerPath];}
 assert.deepEqual(reply,{status:400,body:{success:false,code:'IDENTITY_DOCUMENT_REJECTED',issues:['too_far','cut_off'],message:'The identity photo needs to be retaken.'}});
});

test('source: submission uses the same rule as upload',async()=>{
 const src=await require('node:fs/promises').readFile(path.join(__dirname,'../src/services/patientVerificationSubmission.service.js'),'utf8');
 assert.match(src,/identityProblem\(doc\.identityPreflight\)/);
 assert.doesNotMatch(src,/identityPreflight\.quality !== 'pass'/);
});
