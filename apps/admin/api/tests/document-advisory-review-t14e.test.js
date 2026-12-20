'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const Module=require('node:module');
const fs=require('node:fs'),path=require('node:path');
const policy=require('../src/services/documentAdvisoryReview');
const client=require('../../../client/api/src/document-ai/advisory');
const now=Date.parse('2026-12-14T00:00:00Z');
const hash=x=>createHash('sha256').update(x).digest('hex');
function fixture(){
 const profession={_id:'prof',documentRequirements:[{key:'license',nameAr:'ترخيص',nameEn:'Practice license',required:true,description:'License',expiryRequired:true},{key:'degree',nameAr:'شهادة',nameEn:'Degree',required:false,acceptedFormats:['pdf'],maxSizeMb:2}]};
 const profile={_id:'p',userId:{_id:'u'},professionId:'prof',fullName:'Test Person',isApproved:false};
 const app={_id:'a',providerId:profile,professionId:'prof',status:'under_review'};
 const doc={_id:'d',userId:'u',documentType:'license',isActiveVersion:true,status:'pending_review',storageProvider:'r2',storageKey:'documents/providers/u/license/a.pdf',evidenceSha256:'a'.repeat(64)};
 const shared={_id:'d',applicationId:'a',providerId:'p',requirementKey:'license',fileUrl:doc.storageKey,status:'pending',isActiveVersion:true,userDocumentId:'d'};
 const snapshot=policy.ruleSnapshot(profession);
 const row={_id:'d',userId:'u',state:'completed',ruleHash:snapshot.hash,nameHash:hash(profile.fullName),evidenceSha256:doc.evidenceSha256,consentAt:new Date(now-1000),expiresAt:new Date(now+1000),finishedAt:new Date(now-500),result:{version:'t14d-doc-v2',quality:'pass',ocr:'pass',nameMatch:'pass',classification:'pass',suggestedKey:'degree',authenticity:'pass',rawOcr:'private'}};
 return {profession,profile,app,doc,shared,snapshot,row,read:()=>policy.project(row,doc,shared,app,profile,snapshot,now)};
}
test('configured dynamic requirements produce the exact Client fingerprint, independent of order',()=>{
 const f=fixture();const clientRules=f.profession.documentRequirements.map(r=>({scope:'provider_type',documentType:r.key,label:r.nameEn,labelAr:r.nameAr,description:r.description||null,required:r.required!==false,expiryRequired:r.expiryRequired===true,acceptedFormats:r.acceptedFormats||['pdf','jpg','jpeg','png'],maxSizeMb:r.maxSizeMb||5}));
 assert.equal(f.snapshot.hash,client.rulesHash(clientRules));
 assert.equal(f.snapshot.hash,policy.ruleSnapshot({...f.profession,documentRequirements:[...f.profession.documentRequirements].reverse()}).hash);
 f.profession.documentRequirements[0].description='Changed';assert.notEqual(f.snapshot.hash,policy.ruleSnapshot(f.profession).hash);
 assert.equal(policy.ruleSnapshot({code:'nurse'}),null);
});
test('completed review uses allowlisted checks and recomputes classification, never claims authenticity',()=>{
 const f=fixture();const result=f.read();assert.deepEqual(result,{state:'completed',checks:{quality:'pass',ocr:'pass',nameMatch:'pass',classification:'review',authenticity:'not_checked'},suggestedKey:'degree',finishedAt:new Date(now-500).toISOString()});
 assert.doesNotMatch(JSON.stringify(result),/private|storageKey|evidenceSha256|nameHash|ruleHash/);
 f.row.result.suggestedKey='unconfigured';assert.equal(f.read().checks.classification,'not_checked');assert.equal(f.read().suggestedKey,null);
 f.row.result.ocr='review';f.row.result.suggestedKey='degree';assert.equal(f.read().suggestedKey,null);
});
test('changed evidence, profile name, requirement configuration, or opaque object key cannot show old findings',()=>{
 for(const change of [f=>f.doc.evidenceSha256='b'.repeat(64), f=>f.profile.fullName='Changed', f=>f.row.ruleHash='old', f=>f.shared.fileUrl='another', f=>f.doc.storageProvider='local',f=>f.shared.requirementKey='degree']){const f=fixture();change(f);assert.deepEqual(f.read(),{state:'stale'});}
 const f=fixture();assert.deepEqual(policy.project(f.row,f.doc,f.shared,f.app,f.profile,null,now),{state:'stale'});
});
test('cross-account, cross-application, cross-provider, service-scoped, closed and superseded evidence never returns findings',()=>{
 for(const change of [f=>f.row.userId='other',f=>f.doc.userId='other',f=>f.shared.applicationId='other',f=>f.shared.providerId='other',f=>f.doc.serviceCatalogId='service',f=>f.shared.serviceAccessId='service',f=>f.app.status='approved',f=>f.profile.isApproved=true,f=>f.shared.isActiveVersion=false,f=>f.doc.isActiveVersion=false,f=>f.shared.status='rejected',f=>f.profile.professionId='other']){const f=fixture();change(f);assert.equal(f.read(),null);}
});
test('expired consent metadata is suppressed, abandoned queues and malformed AI safely require manual review',()=>{
 const f=fixture();f.row.expiresAt=new Date(now);assert.equal(f.read(),null);
 f.row.expiresAt=new Date(now+1000);f.row.state='processing';assert.deepEqual(f.read(),{state:'processing'});f.row.consentAt=new Date(now-86400000);assert.deepEqual(f.read(),{state:'unavailable'});
 f.row.state='completed';f.row.result.quality='verified';assert.deepEqual(f.read(),{state:'unavailable'});
});
function harness(f){const queries=[];const filename=path.resolve(__dirname,'../src/services/documentAdvisoryReview.js');const m=new Module(filename,module);m.filename=filename;m.paths=Module._nodeModulePaths(path.dirname(filename));const original=m.require.bind(m);m.require=n=>n==='mongoose'?{connection:{collection:name=>({find:(filter,options)=>{queries.push({name,filter,options});return {maxTimeMS:ms=>({toArray:async()=>name==='documentadvisories'?[f.row]:[f.doc]})};}})}}:original(n);m._compile(fs.readFileSync(filename,'utf8'),filename);return {queries,load:m.exports.loadDocumentAdvisories};}
test('feature flag and closed applications never query; enabled review performs only two bounded owner-scoped reads',async()=>{
 const f=fixture();f.row.expiresAt=new Date(Date.now()+86400000);f.row.consentAt=new Date(Date.now()-1000);const h=harness(f);const previous=process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED;
 try{delete process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED;assert.equal((await h.load(f.app,f.profile,f.profession,[f.shared])).size,0);assert.equal(h.queries.length,0);
 process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED='true';assert.equal((await h.load({...f.app,status:'approved'},f.profile,f.profession,[f.shared])).size,0);assert.equal(h.queries.length,0);
 const result=await h.load(f.app,f.profile,f.profession,[f.shared]);assert.equal(result.get('d').state,'completed');assert.equal(h.queries.length,2);assert.ok(h.queries.every(q=>q.filter.userId==='u'&&q.filter._id.$in.join()==='d'));assert.equal(h.queries[1].filter.serviceAccessId,null);
 }finally{if(previous===undefined)delete process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED;else process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED=previous;}
});
