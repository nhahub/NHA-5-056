const {test}=require('node:test');const assert=require('node:assert/strict');
const A=require('../src/document-ai/advisory');
const {downloadEvidence}=require('../src/verification-ai/evidence');
const rule={documentType:'license',scope:'provider_type',label:'Practice license',labelAr:'ترخيص مزاولة المهنة',status:'missing'};
test('rule hash stable across upload status and order, changes when requirements change',()=>{
 const other={...rule,documentType:'degree'};
 assert.equal(A.rulesHash([rule,other]),A.rulesHash([other,{...rule,status:'approved'}]));
 assert.notEqual(A.rulesHash([rule]),A.rulesHash([{...rule,expiryRequired:true}]));
 assert.equal(A.candidatesFor([{...rule,status:'approved'}]).length,1);
});
test('advisory responses exclude raw data and cannot assert authenticity',()=>{
 const raw={version:A.VERSION,quality:'pass',ocr:'pass',nameMatch:'pass',suggestedKey:'license',authenticity:'pass',text:'private'};
 const result=A.sanitize(raw,A.candidatesFor([rule]),'degree');
 assert.equal(result.classification,'review');assert.equal(result.authenticity,'not_checked');assert.equal(result.text,undefined);
 assert.equal(A.sanitize({...raw,quality:'review'},A.candidatesFor([rule]),'license').suggestedKey,null);
 assert.throws(()=>A.sanitize({...raw,nameMatch:'approved'},[],'license'));
});
test('eligibility excludes inactive, reviewed, legacy, scoped and oversized evidence',()=>{
 const doc={isActiveVersion:true,storageProvider:'r2',status:'pending_review',evidenceSha256:'a'.repeat(64),mimeType:'application/pdf',fileSize:100};
 assert.equal(A.eligible(doc),true);
 for(const change of [{isActiveVersion:false},{status:'approved'},{serviceAccessId:'x'},{storageProvider:'local'},{fileSize:6000000},{evidenceSha256:null}])assert.equal(A.eligible({...doc,...change}),false);
});
test('retry and lease policy are bounded',()=>{
 const now=new Date('2026-01-01');assert.equal(A.retry(1,now).nextAttemptAt.getTime(),now.getTime()+30000);assert.equal(A.retry(3,now).state,'unavailable');assert.equal(A.due(now).consentAt.$gt.getTime(),now.getTime()-A.MAX_AGE);
});
test('PDF evidence requires explicit opt in and valid fingerprint',async()=>{
 const bytes=Buffer.from('%PDF-1.4 synthetic');const options={sign:async()=> 'https://example.invalid/document',fetchImpl:async()=>new Response(bytes)};
 await assert.rejects(downloadEvidence('key',A.digest(bytes),options));
 assert.equal(await downloadEvidence('key',A.digest(bytes),{...options,allowPdf:true}),bytes.toString('base64'));
 await assert.rejects(downloadEvidence('key','a'.repeat(64),{...options,allowPdf:true}));
});
