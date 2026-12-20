// Storage and transaction behaviour; the automatic photo checks have their own tests (verification-gate.test.cjs).
process.env.VERIFICATION_AI_REQUIRED = 'false';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
function load(name, overrides) {
  const file = path.resolve(__dirname, name), m = new Module(file, module);
  m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  const original = m.require.bind(m); m.require = n => Object.hasOwn(overrides, n) ? overrides[n] : original(n);
  m._compile(fs.readFileSync(file, 'utf8'), file); return m.exports;
}
const uid = '1'.repeat(24), pid = '2'.repeat(24), docId = '3'.repeat(24);
function draftHarness({ profileStatus = 'none', pending = false, missing = false, conflict = false, noTransactions = false } = {}) {
  const events = []; let revision = 0;
  const session = { async withTransaction(work) { if (noTransactions) throw Object.assign(Error('standalone'), { code: 20 }); const before = revision; try { return await work(); } catch (e) { revision = before; throw e; } }, async endSession() { events.push('end'); } };
  const query = v => ({ session(s) { assert.equal(s, session); return Promise.resolve(v); } });
  const svc = load('../src/services/patientIdentityMutation.service.js', {
    mongoose: { startSession: async () => session },
    '../models/PatientProfile': { findOne: q => { assert.deepEqual(q, {userId:uid}); return query(missing ? null : {_id:pid, identityStatus:profileStatus}); }, updateOne: async (q,u,o) => { assert.equal(o.session,session); assert.equal(u.$inc.verificationRevision,1); events.push('lock'); revision++; return {matchedCount:conflict?0:1}; } },
    '../models/PatientVerification': { exists: q => { assert.deepEqual(q,{patientId:pid,status:'pending'}); return query(pending); } }
  });
  return { svc, session, events, revision:()=>revision };
}
test('draft mutation writes profile before document work, including legacy orphan pending', async () => {
  const h = draftHarness({profileStatus:'pending'});
  const result = await h.svc.withPatientDraft(uid, async s => { assert.equal(s,h.session); h.events.push('document'); return 17; });
  assert.equal(result,17); assert.deepEqual(h.events,['lock','document','end']); assert.equal(h.revision(),1);
});
test('pending review, verified, missing profile and lost lock fail before evidence work', async () => {
  for (const [o,code] of [[{pending:true},'DOCUMENT_IN_REVIEW'],[{profileStatus:'verified'},'ALREADY_VERIFIED'],[{missing:true},'PROFILE_NOT_FOUND'],[{conflict:true},'VERIFICATION_CHANGED'],[{noTransactions:true},'TRANSACTIONS_REQUIRED']]) {
    const h = draftHarness(o); await assert.rejects(h.svc.withPatientDraft(uid, () => assert.fail('must not write')), {code}); assert.equal(h.revision(),0); assert.equal(h.events.at(-1),'end');
  }
});
test('failed document mutation rolls back profile lock in transaction double', async () => {
  const h = draftHarness(); await assert.rejects(h.svc.withPatientDraft(uid, () => {throw Error('write failed');}), /write failed/); assert.equal(h.revision(),0);
});
test('identity write guard locks actual pending or approved names, allows same values and orphan pending', async () => {
  const p = {_id:pid,fullName:'Synthetic',dateOfBirth:'1990-01-01',identityStatus:'pending',verificationRevision:2};
  const locked = load('../src/services/patientIdentityFields.js', {'../models/PatientVerification':{exists:async()=>true}});
  assert.equal(await locked.identityWriteGuard(p,{fullName:'Synthetic'}),null);
  await assert.rejects(locked.identityWriteGuard(p,{fullName:'Different'}),{code:'PROFILE_LOCKED'});
  await assert.rejects(locked.identityWriteGuard({...p,identityStatus:'verified'},{dateOfBirth:'1991-01-01'}),{code:'PROFILE_LOCKED'});
  const orphan = load('../src/services/patientIdentityFields.js', {'../models/PatientVerification':{exists:async()=>false}});
  assert.deepEqual(await orphan.identityWriteGuard(p,{fullName:'Different'}),{identityStatus:'pending',verificationRevision:2});
  assert.deepEqual(await orphan.identityWriteGuard({...p,identityStatus:'none',verificationRevision:undefined},{fullName:'Different'}),{identityStatus:{$in:['none',null]},verificationRevision:{$in:[0,null]}});
});
function deleteHarness({ referenced=false, failedCommit=false, legacy=false, foreign=false, remaining=false, cleanupError=false, historicalReference=false, retirementError=false }={}) {
  const events=[]; const session={};
  const row={_id:docId,userId:uid,storageProvider:'r2',storageKey:'private/synthetic',evidenceSha256:legacy?undefined:'a'.repeat(64),status:'pending_review'};
  const svc=load('../src/services/document.service.js',{
    '../models/UserDocument':{UserDocument:{db:{db:{}},findOne:q=>({session:s=>{assert.equal(s,session);assert.equal(q.userId,uid);return foreign?null:row;}}),deleteOne:async(q,o)=>{assert.equal(o.session,session);events.push('metadata');return {deletedCount:1};},exists:async()=>remaining}},
    '../models/PatientVerification':{exists:q=>q.$or[0].idDocumentId?{session:()=>referenced}:Promise.resolve(false)},
    '../models/ProviderProfile':{},'../models/DocumentAuditLog':{},'../models/ProviderDocument':{},'../config/r2':{},'../config/documentRequirements':{},'./documentRules.service':{},'./providerDocument.service':{},
    './evidenceReferences':{isReferenced:async(db,e,o)=>{assert.equal(o.session,session);assert.equal(e.id,docId);return historicalReference;}},
    '../models/EvidenceRetirement':{create:async([data],o)=>{assert.equal(o.session,session);assert.equal(data._id,docId);if(retirementError)throw Error('ledger unavailable');events.push('retired');}},
    './r2.service':{deleteObject:async()=>{events.push('bytes');if(cleanupError)throw Error('storage down');}},
    './patientIdentityMutation.service':{withPatientDraft:async (id,work)=>{assert.equal(id,uid); const result=await work(session); if(failedCommit)throw Error('unknown commit');events.push('commit');return result;}}
  });return {svc,events};
}
test('draft removal records retirement before metadata deletion; bytes stay private for reconciliation', async()=>{
  const h=deleteHarness();assert.equal(await h.svc.deleteUserDocument(docId,uid,'patient'),true);assert.deepEqual(h.events,['retired','metadata','commit']);
});
test('no byte deletion for referenced, foreign, failed commit, legacy or shared-key records', async()=>{
  for (const [opts,events,code] of [[{referenced:true},[],'DOCUMENT_IN_REVIEW'],[{foreign:true},[],'NOT_FOUND'],[{historicalReference:true},[],'DOCUMENT_IN_REVIEW'],[{failedCommit:true},['retired','metadata'],null],[{legacy:true},['retired','metadata','commit'],null],[{remaining:true},['retired','metadata','commit'],null]]) {
    const h=deleteHarness(opts);if(code)await assert.rejects(h.svc.deleteUserDocument(docId,uid,'patient'),{code});else if(opts.failedCommit)await assert.rejects(h.svc.deleteUserDocument(docId,uid,'patient'),/unknown commit/);else await h.svc.deleteUserDocument(docId,uid,'patient');assert.deepEqual(h.events,events);
  }
});
test('retirement ledger failure prevents document deletion',async()=>{const h=deleteHarness({retirementError:true});await assert.rejects(h.svc.deleteUserDocument(docId,uid,'patient'),/ledger unavailable/);assert.deepEqual(h.events,[]);});
function uploadHarness({commitError=false,ambiguous=false}={}) {
  const events=[], session={}, buf=Buffer.from('synthetic bytes only'); let stored;
  const q=v=>({sort(){return this;},session(s){assert.equal(s,session);return this;},then(a,b){return Promise.resolve(v).then(a,b);}});
  const svc=load('../src/services/document.service.js',{
    '../models/UserDocument':{UserDocument:{find:()=>q([]),findOne:()=>q(null),create:async([data],o)=>{assert.equal(o.session,session);stored=data;events.push('record');return [{...data,_id:docId}];}}},
    '../models/DocumentAuditLog':{DocumentAuditLog:{create:async(rows,o)=>{assert.equal(o.session,session);events.push('audit');}}},
    '../models/PatientVerification':{},'../models/ProviderProfile':{},'../models/ProviderDocument':{},'./providerDocument.service':{},'./documentRules.service':{fileProblem:()=>null},
    '../config/documentRequirements':{PATIENT_DOCUMENTS_CONFIG:[{type:'national_id_front',required:true}]},'../config/r2':{buildObjectKey:()=> 'private/server-key'},
    './r2.service':{putObject:async o=>{assert.deepEqual(o.body,buf);events.push('put');},deleteObject:async()=>events.push('cleanup')},
    './patientIdentityMutation.service':{withPatientDraft:async(id,work)=>{assert.equal(id,uid);events.push('lock');const v=await work(session);if(commitError)throw Object.assign(Error('commit error'),{hasErrorLabel:l=>ambiguous&&l==='UnknownTransactionCommitResult'});events.push('commit');return v;}}
  });
  const run=()=>svc.saveUserDocumentToR2({_id:uid,role:'patient'},{documentType:'national_id_front',file:{buffer:buf,mimetype:'image/png',size:buf.length,originalname:'synthetic.png'}});
  return {run,events,stored:()=>stored,buf};
}
test('server upload saves hash and evidence metadata in draft transaction',async()=>{
  const h=uploadHarness();await h.run();assert.deepEqual(h.events,['put','lock','record','audit','commit']);assert.equal(h.stored().evidenceSha256,require('node:crypto').createHash('sha256').update(h.buf).digest('hex'));
});
test('upload failure cleans new object except ambiguous commit, where it retains evidence',async()=>{
  for(const ambiguous of [false,true]){const h=uploadHarness({commitError:true,ambiguous});await assert.rejects(h.run(),/commit error/);assert.equal(h.events.includes('cleanup'),!ambiguous);}
});
test('patient cannot obtain direct PUT URL or complete an old direct-upload token',async()=>{
  const svc=load('../src/services/documentUpload.service.js',{'../models/UserDocument':{},'../models/ProviderProfile':{},'../models/ProviderApplication':{},'./r2.service':{},'./providerDocument.service':{},'./documentRules.service':{},'./document.service':{},'../middleware/upload.middleware':{},'../config/r2':{}});
  const user={_id:uid,role:'patient'};await assert.rejects(svc.initiateDocumentUpload(user,{}),{statusCode:400});await assert.rejects(svc.completeDocumentUpload(user,{}),{statusCode:400});
});
