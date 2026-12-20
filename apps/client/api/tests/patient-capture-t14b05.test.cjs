const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const policy = require('../src/services/patientCapturePolicy');
const c = policy.newCredentials();
const row = { captureId: c.captureId, secretHash: policy.digest(c.secret), state: 'open', expiresAt: new Date(Date.now()+10000) };
test('random credentials, no plaintext storage and constant-time digest validation', () => {
  assert.equal(policy.validId(c.captureId), true); assert.equal(policy.validSecret(c.secret), true);
  assert.notEqual(policy.newCredentials().secret,c.secret); assert.notEqual(row.secretHash,c.secret);
  assert.equal(policy.assertOpen(row,c),row);
});
test('expired, wrong, malformed, consumed or cancelled credentials fail closed', () => {
  for (const [r,k] of [[null,c],[{...row,expiresAt:new Date(0)},c],[{...row,state:'completed'},c],[{...row,state:'cancelled'},c],[row,{...c,secret:'a'.repeat(43)}],[row,{...c,captureId:'wrong'}],[row,{...c,secret:{}}]]) assert.throws(()=>policy.assertOpen(r,k),{code:'CAPTURE_UNAVAILABLE'});
});
test('public status contains no capability or secret digest', () => {
  assert.deepEqual(policy.publicStatus(row),{state:'open',expiresAt:row.expiresAt});
  assert.deepEqual(policy.publicStatus({...row,expiresAt:new Date(0)}),{state:'expired'});
  assert.equal(policy.publicStatus({...row,state:'completed',documentId:'doc'}).documentId,'doc');
});
function harness() {
  const rows=new Map(); const session={}; let writes=0; let fail=false;
  const q = val => ({session(s){assert.equal(s,session);return this;},lean:async()=>val});
  const Capture={findById:id=>q(rows.get(id)),findOne:({ _id,captureId })=>q(rows.get(_id)?.captureId===captureId?rows.get(_id):null),updateOne:async(filter,update,options)=>{assert.equal(options.session,session);const old=rows.get(filter._id);if(!old&&!options.upsert)return{matchedCount:0};if(filter.captureId&&old?.captureId!==filter.captureId)return{matchedCount:0};if(filter.state&&old?.state!==filter.state)return{matchedCount:0};if(filter.expiresAt&&!(old.expiresAt>filter.expiresAt.$gt))return{matchedCount:0};rows.set(filter._id,{...old,...update.$set});return{matchedCount:old?1:0};}};
  const withPatientDraft=async(id,fn)=>{const snapshot=structuredClone(rows);try{return await fn(session);}catch(e){rows.clear();for(const [k,v]of snapshot)rows.set(k,v);throw e;}};
  const sharp=()=>({metadata:async()=>({format:'jpeg',width:640,height:480}),rotate(){return this;},resize(){return this;},jpeg(){return this;},toBuffer:async()=>Buffer.from('normalized')});
  const stubs={'../models/PatientCaptureSession':Capture,'./patientIdentityMutation.service':{withPatientDraft},'./document.service':{saveUserDocumentToR2:async(user,opts)=>withPatientDraft(user._id,async s=>{await opts.beforePersist(s);assert.equal(opts.documentType,'profile_photo');assert.equal(opts.file.originalname,'selfie.jpg');assert.equal(opts.file.buffer.toString(),'normalized');assert.equal(policy.validId(opts.captureSessionId),true);if(fail)throw new Error('storage failure');await opts.afterPersist({_id:'doc'},s);writes++;return{_id:'doc'};})},sharp};
  const f=path.resolve(__dirname,'../src/services/patientCapture.service.js');const m=new Module(f,module);m.filename=f;m.paths=Module._nodeModulePaths(path.dirname(f));const original=m.require.bind(m);m.require=n=>Object.hasOwn(stubs,n)?stubs[n]:original(n);m._compile(fs.readFileSync(f,'utf8'),f);
  return {service:m.exports,rows,writes:()=>writes,fail:()=>{fail=true;}};
}
const jpeg={mimetype:'image/jpeg',buffer:Buffer.from('synthetic')};
test('feature flag disabled preserves legacy path; no session can be issued',async()=>{const old=process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;try{await assert.rejects(harness().service.issue('A'),{code:'CAPTURE_DISABLED'});}finally{if(old!==undefined)process.env.PATIENT_CAMERA_CAPTURE_REQUIRED=old;}});
test('real service: owner-only inspection, cooldown, cancellation and reissue',async()=>{process.env.PATIENT_CAMERA_CAPTURE_REQUIRED='true';try{const {service,rows}=harness();const issued=await service.issue('A');assert.equal(rows.get('A').secret,undefined);assert.equal((await service.inspect('A',issued)).state,'open');await assert.rejects(service.inspect('B',issued),{code:'CAPTURE_UNAVAILABLE'});assert.equal((await service.status('B',issued.captureId)).state,'expired');await assert.rejects(service.issue('A'),{code:'CAPTURE_RATE_LIMIT'});await service.cancel('A',issued.captureId);await assert.rejects(service.inspect('A',issued),{code:'CAPTURE_UNAVAILABLE'});rows.get('A').issuedAt=new Date(0);const next=await service.issue('A');assert.notEqual(next.captureId,issued.captureId);await assert.rejects(service.inspect('A',issued),{code:'CAPTURE_UNAVAILABLE'});}finally{delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;}});
test('real service: single successful upload, no reuse, owner binding and status redaction',async()=>{process.env.PATIENT_CAMERA_CAPTURE_REQUIRED='true';try{const h=harness();const issued=await h.service.issue('A');await assert.rejects(h.service.upload({_id:'B',role:'patient'},issued,jpeg),{code:'CAPTURE_UNAVAILABLE'});await assert.rejects(h.service.upload({_id:'A',role:'patient'},issued,{mimetype:'application/pdf'}),{code:'INVALID_CAPTURE'});assert.deepEqual(await h.service.upload({_id:'A',role:'patient'},issued,jpeg),{documentId:'doc',state:'completed'});assert.equal(h.writes(),1);await assert.rejects(h.service.upload({_id:'A',role:'patient'},issued,jpeg),{code:'CAPTURE_UNAVAILABLE'});assert.equal((await h.service.status('A',issued.captureId)).documentId,'doc');assert.notEqual(h.rows.get('A').secretHash,policy.digest(issued.secret));}finally{delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;}});
test('real service: failed document persistence does not consume the session',async()=>{process.env.PATIENT_CAMERA_CAPTURE_REQUIRED='true';try{const h=harness();const issued=await h.service.issue('A');h.fail();await assert.rejects(h.service.upload({_id:'A',role:'patient'},issued,jpeg),/storage failure/);assert.equal((await h.service.inspect('A',issued)).state,'open');assert.equal(h.writes(),0);}finally{delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;}});
test('when enabled, legacy arbitrary selfie is excluded from draft; ID remains usable',()=>{process.env.PATIENT_CAMERA_CAPTURE_REQUIRED='true';try{const {draftFromDocuments}=require('../src/services/patientVerificationPolicy');const base={_id:'a',isActiveVersion:true,storageProvider:'r2',storageKey:'private/key',evidenceSha256:'a'.repeat(64),mimeType:'image/jpeg'};const doc={...base,documentType:'profile_photo'};assert.equal(draftFromDocuments([doc],null).selfie,null);assert.equal(draftFromDocuments([{...doc,captureSessionId:c.captureId}],null).selfie.documentId,'a');assert.equal(draftFromDocuments([{...base,documentType:'national_id_front'}],null).idDocument.documentId,'a');}finally{delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;}});

test('completed capture receipt survives original QR expiry without reopening upload',async()=>{
 const previous=process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;process.env.PATIENT_CAMERA_CAPTURE_REQUIRED='true';
 try{const h=harness();const issued=await h.service.issue('A');await h.service.upload({_id:'A',role:'patient'},issued,jpeg);
 const receipt=h.rows.get('A');const afterOriginal=+issued.expiresAt+1;
 assert.ok(+receipt.expiresAt>afterOriginal);assert.equal(policy.publicStatus(receipt,afterOriginal).documentId,'doc');
 assert.throws(()=>policy.assertOpen(receipt,issued,afterOriginal),{code:'CAPTURE_UNAVAILABLE'});
 assert.equal(policy.publicStatus(receipt,+receipt.expiresAt).state,'expired');
 assert.equal((await h.service.cancel('A',issued.captureId)).state,'completed');
 assert.equal(h.writes(),1);
 }finally{if(previous===undefined)delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;else process.env.PATIENT_CAMERA_CAPTURE_REQUIRED=previous;}
});
