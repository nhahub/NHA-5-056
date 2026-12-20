// Storage and transaction behaviour; the automatic photo checks have their own tests (verification-gate.test.cjs).
process.env.VERIFICATION_AI_REQUIRED = 'false';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evaluatePatientEligibility, effectiveVerificationStatus, draftFromDocuments } = require('../src/services/patientVerificationPolicy');
const complete = { fullName: 'حساب اختبار تجريبي', dateOfBirth: '1990-01-01', gender: 'male', location: { governorate: 'cairo', area: 'test' } };
for (const status of ['none', 'pending', 'rejected', 'unknown', 'verified']) {
  test(`booking gate: ${status} with complete profile`, () => {
    const result = evaluatePatientEligibility({ ...complete, identityStatus: status, documentsApproved: true });
    assert.equal(result.completeness, 100);
    assert.equal(result.bookingEligible, status === 'verified');
  });
}
test('verified incomplete profile cannot book', () => {
  const result = evaluatePatientEligibility({ ...complete, fullName: ' ', location: { governorate: 'cairo' }, identityStatus: 'verified' });
  assert.deepEqual(result.missingFields, ['fullName', 'city']);
  assert.equal(result.bookingEligible, false);
});
test('legacy orphan pending upload can resume; real pending stays pending', () => {
  assert.equal(effectiveVerificationStatus('pending', null, null), 'none');
  assert.equal(effectiveVerificationStatus('pending', {}, null), 'pending');
  assert.equal(effectiveVerificationStatus('pending', null, { status: 'rejected' }), 'rejected');
  assert.equal(effectiveVerificationStatus('verified', null, null), 'verified');
});
const document = (overrides = {}) => ({ _id: 'a'.repeat(24), documentType: 'national_id_front', storageKey: 'private/test', evidenceSha256: 'a'.repeat(64), storageProvider: 'r2', isActiveVersion: true, uploadedAt: '2026-01-02', originalFileName: 'synthetic.png', mimeType: 'image/png', fileSize: 10, ...overrides });
test('draft returns only metadata for active, private, general documents', () => {
  const draft = draftFromDocuments([document(), document({ _id: 'b'.repeat(24), documentType: 'profile_photo' })], null);
  assert.equal(draft.idDocument.documentId, 'a'.repeat(24));
  assert.equal(draft.selfie.documentId, 'b'.repeat(24));
  assert.equal(draft.idDocument.storageKey, undefined);
  assert.equal(draft.selfie.previewUrl, undefined);
});
test('old attempts, inactive versions, local uploads, wrong scope and non-image selfies cannot resume', () => {
  const result = draftFromDocuments([document({ uploadedAt: '2025-01-01' }), document({ isActiveVersion: false }), document({ storageProvider: 'local' }), document({ serviceAccessId: 'x' }), document({ serviceCatalogId: 'x' }), document({ documentType: 'profile_photo', mimeType: 'application/pdf' })], { submittedAt: '2026-01-01' });
  assert.deepEqual(result, { idDocument: null, selfie: null });
});
test('draft selects newest eligible document per slot', () => {
  assert.equal(draftFromDocuments([document(), document({ _id: 'b'.repeat(24) })], null).idDocument.documentId, 'a'.repeat(24));
});

// Execute the real submission service against transaction/model doubles; no live identity data.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
function submissionHarness({ status = 'none', pending = false, wrongOwner = false, local = false, failInsert = false, legacy = false, sameBytes = false, reused = false, backMissing = false, backType = "national_id_back", backMime = "image/png", backDuplicate = false, frontMime = "image/png", selective = null } = {}) {
  const userId = '1'.repeat(24), idDocumentId = '2'.repeat(24), selfieDocumentId = '3'.repeat(24), backId = '5'.repeat(24);
  let state = { identityStatus: status, submissions: [] }, ended = false;
  const now = Date.now();
  const latest = selective && { _id:'9'.repeat(24), patientId:userId,patientUserId:userId,status:'rejected', reviewedBy:'8'.repeat(24), reviewedAt:new Date(now-1000), submittedAt:new Date(now-2000), evidenceVersion:1, reusableEvidenceSlots:['idDocument'], idDocumentId, selfieDocumentId, idDocumentKey:'private/'+idDocumentId, idDocumentSha256:'a'.repeat(64), identitySnapshot:{fullName:complete.fullName,dateOfBirth:complete.dateOfBirth}, ...selective.latest };

  const session = { async withTransaction(fn) { const before = structuredClone(state); try { return await fn(); } catch (e) { state = before; throw e; } }, async endSession() { ended = true; } };
  const query = value => ({ session(s) { assert.equal(s, session); return Promise.resolve(value); } });
  const overrides = {
    mongoose: { startSession: async () => session },
    '../models/PatientProfile': { findOne: filter => { assert.equal(filter.userId, userId); return query({ _id: userId, userId, ...complete, identityStatus: state.identityStatus }); }, updateOne: async (filter, update, options) => { assert.equal(options.session, session); state.identityStatus = update.$set.identityStatus; return { matchedCount: 1 }; } },
    '../models/PatientVerification': { exists: filter => { if (filter.status === "pending") { assert.equal(filter.patientId, userId); return query(pending || state.submissions.length > 0); } return query(selective ? filter.$or[0].idDocumentId.$in.some(id=>[idDocumentId,...(selective.reuseSelfie?[selfieDocumentId]:[])].includes(id)) : reused); }, findOne: () => ({sort(){return this;},session(s){assert.equal(s,session);return this;},lean:async()=>latest}), create: async ([row], options) => { assert.equal(options.session, session); if (failInsert) throw new Error('insert failed'); state.submissions.push(row); return [{ ...row, _id: '4'.repeat(24) }]; } },
    '../models/UserDocument': { UserDocument: { findOne: filter => { assert.equal(filter.userId, userId); assert.equal(filter.isActiveVersion, true); assert.equal(filter.serviceAccessId, null); return query((wrongOwner || (filter._id === backId && backMissing)) ? null : document({ _id: filter._id, ...(selective ? {userId,uploadedAt:new Date(now-(filter._id===idDocumentId?3000:500))} : {}), documentType: filter._id === idDocumentId ? 'national_id_front' : filter._id === backId ? backType : 'profile_photo', mimeType: filter._id === backId ? backMime : filter._id === idDocumentId ? frontMime : 'image/png', storageProvider: local ? 'local' : 'r2', storageKey: 'private/' + filter._id, evidenceSha256: legacy ? undefined : (sameBytes || filter._id === idDocumentId || (filter._id === backId && backDuplicate) ? 'a' : filter._id === backId ? 'c' : 'b').repeat(64) })); } } },
  };
  const file = path.resolve(__dirname, '../src/services/patientVerificationSubmission.service.js');
  const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file)); const original = m.require.bind(m);
  m.require = name => Object.hasOwn(overrides, name) ? overrides[name] : original(name); m._compile(fs.readFileSync(file, 'utf8'), file);
  return { run: (body = { idDocumentId, selfieDocumentId }) => m.exports.submitPatientVerification(userId, body), state: () => state, ended: () => ended };
}
test('submission creates pending record and updates profile in the same session, redacts storage keys', async () => {
  const h = submissionHarness(); const result = await h.run(); assert.equal(result.status, 'pending'); assert.equal(h.state().identityStatus, 'pending'); assert.equal(h.state().submissions.length, 1); assert.equal(result.idDocumentKey, undefined); assert.equal(h.ended(), true);
  await assert.rejects(h.run(), { code: 'PENDING_EXISTS' });
});
test('submitted, verified, foreign, local and malformed inputs cannot create a new submission', async () => {
  for (const [options, code] of [[{ pending: true }, 'PENDING_EXISTS'], [{ status: 'verified' }, 'ALREADY_VERIFIED'], [{ wrongOwner: true }, 'ID_DOCUMENT_NOT_FOUND'], [{ local: true }, 'INVALID_STORAGE']]) { const h = submissionHarness(options); await assert.rejects(h.run(), { code }); assert.equal(h.state().submissions.length, 0); assert.equal(h.ended(), true); }
  await assert.rejects(submissionHarness().run({ idDocumentId: {}, selfieDocumentId: '3'.repeat(24) }), { code: 'INVALID_DOCUMENT_IDS' });
});
test('model-double transaction rolls back profile update when insertion fails', async () => {
  const h = submissionHarness({ failInsert: true }); await assert.rejects(h.run(), /insert failed/); assert.equal(h.state().identityStatus, 'none'); assert.equal(h.state().submissions.length, 0); assert.equal(h.ended(), true);
});

test('new submission stores immutable evidence manifest and identity snapshot', async () => {
  const h = submissionHarness(); const result = await h.run(); const [row] = h.state().submissions;
  assert.equal(row.evidenceVersion, 1); assert.equal(row.idDocumentSha256, 'a'.repeat(64)); assert.equal(row.selfieSha256, 'b'.repeat(64));
  assert.equal(row.identitySnapshot.fullName, complete.fullName); assert.equal(result.identitySnapshot, undefined);
});
test('legacy mutable evidence, duplicate bytes and previously submitted evidence are rejected', async () => {
  for (const [options, code] of [[{legacy:true}, 'EVIDENCE_REUPLOAD_REQUIRED'], [{sameBytes:true}, 'DUPLICATE_EVIDENCE'], [{reused:true}, 'EVIDENCE_ALREADY_SUBMITTED']]) {
    const h = submissionHarness(options); await assert.rejects(h.run(), {code}); assert.equal(h.state().submissions.length, 0);
  }
  assert.deepEqual(draftFromDocuments([document({evidenceSha256: undefined})], null), {idDocument:null, selfie:null});
});

test('enabled camera policy rejects legacy gallery selfie at submission', async () => {
  const prior = process.env.PATIENT_CAMERA_CAPTURE_REQUIRED;
  process.env.PATIENT_CAMERA_CAPTURE_REQUIRED = 'true';
  try { await assert.rejects(submissionHarness().run(), { code: 'CAMERA_CAPTURE_REQUIRED' }); }
  finally { if (prior === undefined) delete process.env.PATIENT_CAMERA_CAPTURE_REQUIRED; else process.env.PATIENT_CAMERA_CAPTURE_REQUIRED = prior; }
});

const withBack = async fn => {
  const before = process.env.PATIENT_ID_BACK_REQUIRED;
  process.env.PATIENT_ID_BACK_REQUIRED = 'true';
  try { await fn(); } finally { if (before === undefined) delete process.env.PATIENT_ID_BACK_REQUIRED; else process.env.PATIENT_ID_BACK_REQUIRED = before; }
};
const triple = { idDocumentId: '2'.repeat(24), selfieDocumentId: '3'.repeat(24), idBackDocumentId: '5'.repeat(24) };
test('v2 submission persists private back evidence and does not expose storage references', () => withBack(async () => {
  const h = submissionHarness(); const result = await h.run(triple); const [row] = h.state().submissions;
  assert.equal(row.evidenceVersion, 2); assert.equal(row.idBackDocumentId, triple.idBackDocumentId);
  assert.equal(row.idBackDocumentSha256, 'c'.repeat(64)); assert.equal(row.idBackDocumentKey, 'private/' + triple.idBackDocumentId);
  assert.equal(result.idBackDocumentKey, undefined); assert.equal(result.idBackDocumentSha256, undefined);
}));
test('enabled policy rejects missing, invalid, wrong-type, non-image, duplicate or foreign ID back', () => withBack(async () => {
  await assert.rejects(submissionHarness().run(), {code:'ID_BACK_REQUIRED'});
  await assert.rejects(submissionHarness().run({...triple,idBackDocumentId:triple.idDocumentId}), {code:'INVALID_DOCUMENT_IDS'});
  for (const [options,code] of [[{backMissing:true},'INVALID_ID_BACK'],[{backType:'profile_photo'},'INVALID_ID_BACK'],[{backMime:'application/pdf'},'INVALID_ID_BACK'],[{backDuplicate:true},'DUPLICATE_EVIDENCE']]) {
    const h = submissionHarness(options); await assert.rejects(h.run(triple),{code}); assert.equal(h.state().submissions.length,0);
  }
}));
test('v2 draft returns only safe back metadata and respects submitted cutoff', () => withBack(async () => {
  const doc = document({documentType:'national_id_back'});
  assert.equal(draftFromDocuments([doc],null).idBackDocument.documentId,doc._id);
  assert.equal(draftFromDocuments([doc],null).idBackDocument.storageKey,undefined);
  assert.equal(draftFromDocuments([doc],{submittedAt:'2026-01-03'}).idBackDocument,null);
}));

// T14I: old single-sided PDF remains a manual-review contract; new v2 needs images.
test('two-sided identity rejects PDF front on both draft and submission', () => withBack(async () => {
  const doc = document({mimeType:'application/pdf'});
  assert.equal(draftFromDocuments([doc],null).idDocument,null);
  await assert.rejects(submissionHarness({frontMime:'application/pdf'}).run(triple),{code:'INVALID_ID_DOCUMENT'});
}));
test('legacy single-sided PDF stays supported; invalid MIME never resumes or submits', async () => {
  const prev = process.env.PATIENT_ID_BACK_REQUIRED; delete process.env.PATIENT_ID_BACK_REQUIRED;
  try {
    const doc = document({mimeType:'application/pdf'});
    assert.equal(draftFromDocuments([doc],null).idDocument.documentId,doc._id);
    assert.equal((await submissionHarness({frontMime:'application/pdf'}).run()).status,'pending');
    assert.equal(draftFromDocuments([document({mimeType:'text/html'})],null).idDocument,null);
    await assert.rejects(submissionHarness({frontMime:'text/html'}).run(),{code:'INVALID_ID_DOCUMENT'});
    await assert.rejects(submissionHarness({frontMime:'application/pdf'}).run(triple),{code:'INVALID_ID_DOCUMENT'});
  } finally { if(prev!==undefined) process.env.PATIENT_ID_BACK_REQUIRED=prev; }
});
test('invalid legacy timestamp returns complete empty v2 draft shape', () => withBack(async () => {
  assert.deepEqual(draftFromDocuments([document()],{submittedAt:'invalid'}),{idDocument:null,selfie:null,idBackDocument:null});
}));


test('selective resubmission permits only the latest staff-retained slot, creating a new pending manifest', async()=>{
  const previous=process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED='true';
  try {
    const h=submissionHarness({status:'rejected',selective:{}});
    assert.equal((await h.run()).status,'pending');
    assert.equal(h.state().submissions[0].previousVerificationId,'9'.repeat(24));
    assert.equal(h.state().submissions[0].reusableEvidenceSlots,undefined);
    for(const selective of [{latest:{reusableEvidenceSlots:[]}}, {latest:{identitySnapshot:{fullName:'Changed',dateOfBirth:complete.dateOfBirth}}}, {latest:{idDocumentSha256:'f'.repeat(64)}}, {latest:{reviewedBy:null}}, {reuseSelfie:true}, {latest:{submittedAt:new Date(0)}}, {latest:{patientUserId:'foreign'}}]) {
      const blocked=submissionHarness({status:'rejected',selective});
      await assert.rejects(blocked.run(),{code:'EVIDENCE_ALREADY_SUBMITTED'});
      assert.equal(blocked.state().submissions.length,0);
    }
  } finally {if(previous===undefined)delete process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;else process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED=previous;}
});

test('selective draft carries exact private active evidence only, never storage keys or expired evidence',()=>{
  const previous=process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED='true';
  try {
    const now=Date.now(),profile={...complete,_id:'p',userId:'u',identityStatus:'rejected'};
    const doc=document({userId:'u',uploadedAt:new Date(now-3000)});
    const latest={patientId:'p',patientUserId:'u',status:'rejected',reviewedBy:'a',submittedAt:new Date(now-2000),reviewedAt:new Date(now-1000),evidenceVersion:1,reusableEvidenceSlots:['idDocument'],idDocumentId:doc._id,idDocumentKey:doc.storageKey,idDocumentSha256:doc.evidenceSha256,identitySnapshot:complete};
    const value=draftFromDocuments([doc],latest,profile).idDocument;
    assert.equal(value.retainedForReview,true);assert.equal(value.storageKey,undefined);
    for(const changed of [{...doc,evidenceSha256:'b'.repeat(64)},{...doc,userId:'other'},{...doc,isActiveVersion:false},{...doc,uploadedAt:new Date(0)}]) assert.equal(draftFromDocuments([changed],latest,profile).idDocument,null);
    assert.equal(draftFromDocuments([doc],latest,{...profile,fullName:'Changed'}).idDocument,null);
    assert.equal(draftFromDocuments([doc],{...latest,reusableEvidenceSlots:['idDocument','selfie']},profile).idDocument,null);
  } finally {if(previous===undefined)delete process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;else process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED=previous;}
});
