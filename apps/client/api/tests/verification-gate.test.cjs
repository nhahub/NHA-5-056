'use strict';
// Mandatory automatic checks (src/verification-ai/gate.js): a file with a clear problem is refused with the reasons,
// a clean file is accepted with what was checked, and nothing passes unchecked while the AI cannot answer.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.VERIFICATION_AI_SECRET = 's'.repeat(40);
delete process.env.VERIFICATION_AI_URL;
delete process.env.VERIFICATION_AI_REQUIRED;
delete process.env.VERIFICATION_AI_MANUAL_AFTER;

const gate = require('../src/verification-ai/gate');
const client = require('../src/verification-ai/client');
const { publicCheckFields } = require('../src/utils/checkErrors');
const { UserDocument } = require('../src/models/UserDocument');
const PatientProfile = require('../src/models/PatientProfile');

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const jpeg = { mimetype: 'image/jpeg', buffer: Buffer.from('synthetic image') };
const pdf = { mimetype: 'application/pdf', buffer: Buffer.from('%PDF-1.4 synthetic') };
const ID_PASS = { version: 't14d-doc-v2', quality: 'pass', ocr: 'pass', suggestedKey: null, nameMatch: 'not_checked', issues: [] };
const CHECKS = (over = {}) => ({ front_quality: 'pass', back_quality: 'not_checked', selfie_quality: 'pass', face_match: 'pass', anti_spoof: 'pass', ocr: 'pass', name_match: 'pass', birth_match: 'pass', document_authenticity: 'not_checked', active_liveness: 'not_checked', ...over });
const IDENTITY = (over = {}, issues = {}) => ({ version: 't14b-ai-v1', checks: CHECKS(over), recommendation: 'prechecks_passed', issues });
const answer = (...bodies) => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ path: new URL(url).pathname, body: init?.body ? JSON.parse(init.body) : null });
    const next = bodies.length > 1 ? bodies.shift() : bodies[0];
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next() : json(next);
  };
  return { fetchImpl, calls };
};
const refusedWith = (code, issues) => (error) => {
  assert.equal(error.code, code);
  if (issues) assert.deepEqual(error.issues, issues);
  return true;
};

beforeEach(() => {
  delete process.env.VERIFICATION_AI_REQUIRED;
  delete process.env.VERIFICATION_AI_ENABLED;
  delete process.env.VERIFICATION_AI_MANUAL_AFTER;
});

test('checks are required unless switched off explicitly', () => {
  assert.equal(gate.required(), true);
  assert.equal(gate.active(), true);
  process.env.VERIFICATION_AI_REQUIRED = 'false';
  assert.equal(gate.active(), false);
  process.env.VERIFICATION_AI_ENABLED = 'true';
  assert.equal(gate.active(), true);
  assert.equal(gate.required(), false);
});

test('an ID photo is accepted only after it passes, with what was read from the card', async () => {
  const { fetchImpl, calls } = answer({ ...ID_PASS, fields: { birthDate: '1990-05-15', gender: 'male', nationalId: '29005150101234' } });
  const result = await gate.checkIdPhoto(jpeg, 'national_id_front', { fetchImpl });
  assert.equal(calls[0].path, '/v1/document-advisory');
  assert.equal(calls[0].body.extract, 'national_id');
  assert.deepEqual({ q: result.identityPreflight.quality, o: result.identityPreflight.ocr }, { q: 'pass', o: 'pass' });
  assert.equal(result.cardRead.birthDate.toISOString().slice(0, 10), '1990-05-15');
  assert.equal(result.cardRead.nationalIdLast4, '1234');
});

test('an ID photo with a problem is refused with the reasons', async () => {
  await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_front', answer({ ...ID_PASS, quality: 'review', issues: ['glare', 'blurry', 'evil'] })),
    refusedWith('IDENTITY_DOCUMENT_REJECTED', ['glare', 'blurry']));
  await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_back', answer({ ...ID_PASS, ocr: 'review' })),
    refusedWith('IDENTITY_DOCUMENT_REJECTED', ['unreadable']));
  await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_back', answer({ ...ID_PASS, fields: { cardExpiresAt: '2020-01-01' } })),
    refusedWith('IDENTITY_DOCUMENT_REJECTED', ['card_expired']));
});

test('when the AI cannot answer nothing is accepted unchecked; the optional mode lets it through to staff', async () => {
  for (const failure of [new Error('down'), json({ detail: 'Unavailable' }, 503), json({ ...ID_PASS, ocr: 'unavailable' })]) {
    await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_front', answer(failure)), refusedWith('VERIFICATION_CHECK_UNAVAILABLE'));
  }
  process.env.VERIFICATION_AI_REQUIRED = 'false';
  process.env.VERIFICATION_AI_ENABLED = 'true';
  const result = await gate.checkIdPhoto(jpeg, 'national_id_front', answer(new Error('down')));
  assert.equal(result.identityPreflight.quality, 'unavailable');
});

test('a missing or short secret is a configuration problem, not a pass', async () => {
  const saved = process.env.VERIFICATION_AI_SECRET;
  process.env.VERIFICATION_AI_SECRET = 'short';
  try {
    await assert.rejects(client.post('/v1/identity', {}), (error) => error.reason === 'config');
    await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_front'), refusedWith('VERIFICATION_CHECK_UNAVAILABLE'));
  } finally {
    process.env.VERIFICATION_AI_SECRET = saved;
  }
});

test('requests wait their turn and a busy service is retried', async () => {
  let active = 0; let most = 0; let busyOnce = true;
  const fetchImpl = async () => {
    active += 1; most = Math.max(most, active);
    await new Promise((resolve) => setTimeout(resolve, 15));
    active -= 1;
    if (busyOnce) { busyOnce = false; return json({ detail: 'Busy' }, 503, { 'x-verification-capacity': 'busy' }); }
    return json({ ok: true });
  };
  const results = await Promise.all([1, 2, 3].map(() => client.post('/v1/document', {}, { fetchImpl })));
  assert.equal(most, 1);
  assert.deepEqual(results, [{ ok: true }, { ok: true }, { ok: true }]);
});

const evidence = (over = {}) => ({
  front: { _id: 'f', documentType: 'national_id_front', evidenceSha256: 'a'.repeat(64), mimeType: 'image/jpeg', identityPreflight: { quality: 'pass', ocr: 'pass' } },
  back: null,
  profile: { fullName: 'Khaled Mahmoud', dateOfBirth: new Date('1990-05-15T00:00:00Z'), gender: 'male' },
  ...over,
});
const withProfileDouble = async (misses, work) => {
  const original = { findOneAndUpdate: PatientProfile.findOneAndUpdate, updateOne: PatientProfile.updateOne };
  let count = misses;
  const cleared = [];
  PatientProfile.findOneAndUpdate = () => ({ select: () => ({ lean: async () => ({ identityFaceMisses: ++count }) }) });
  PatientProfile.updateOne = async (filter, update) => { cleared.push(update); count = 0; return { modifiedCount: 1 }; };
  try { return await work(cleared); } finally { Object.assign(PatientProfile, original); }
};

test('a clear selfie that matches the ID is accepted and bound to those photos and details', async () => {
  await withProfileDouble(1, async (cleared) => {
    const { fetchImpl, calls } = answer(IDENTITY());
    const check = await gate.checkSelfie('u1', jpeg, { evidence: evidence(), download: async () => 'aW1n', fetchImpl });
    assert.equal(calls[0].path, '/v1/identity');
    assert.equal(calls[0].body.birthDate, '1990-05-15');
    assert.equal(check.outcome, 'passed');
    assert.equal(check.frontSha, 'a'.repeat(64));
    assert.equal(check.recommendation, 'prechecks_passed');
    assert.ok(cleared.length, 'misses are reset by a matching selfie');
    assert.equal(gate.bound(check, evidence().front, null, evidence().profile), true);
    assert.equal(gate.bound(check, evidence().front, null, { ...evidence().profile, fullName: 'Someone Else' }), false);
  });
});

test('selfie photo problems and face mismatches are refused with the reason', async () => {
  await withProfileDouble(0, async () => {
    const options = { evidence: evidence(), download: async () => 'aW1n' };
    await assert.rejects(gate.checkSelfie('u1', jpeg, { ...options, ...answer(IDENTITY({ face_match: 'review', anti_spoof: 'review' }, { selfie: ['no_face', 'x'] })) }),
      refusedWith('SELFIE_REJECTED', ['no_face']));
    await assert.rejects(gate.checkSelfie('u1', jpeg, { ...options, ...answer(IDENTITY({ face_match: 'review' })) }),
      (error) => refusedWith('SELFIE_REJECTED', ['face_not_matched'])(error) && error.attemptsLeft === 2);
    await assert.rejects(gate.checkSelfie('u1', jpeg, { ...options, ...answer(IDENTITY({ anti_spoof: 'review' })) }),
      refusedWith('SELFIE_REJECTED', ['not_live']));
  });
});

test('after a few honest face mismatches the selfie goes to staff flagged instead of being refused forever', async () => {
  await withProfileDouble(2, async () => {
    const check = await gate.checkSelfie('u1', jpeg, { evidence: evidence(), download: async () => 'aW1n', ...answer(IDENTITY({ face_match: 'review' })) });
    assert.equal(check.outcome, 'flagged');
    assert.equal(check.checks.face_match, 'review');
  });
  process.env.VERIFICATION_AI_MANUAL_AFTER = '0';
  await withProfileDouble(9, async () => {
    await assert.rejects(gate.checkSelfie('u1', jpeg, { evidence: evidence(), download: async () => 'aW1n', ...answer(IDENTITY({ face_match: 'review' })) }), refusedWith('SELFIE_REJECTED'));
  });
});

test('a selfie needs the ID front first, and a face check that could not run is not a pass', async () => {
  await assert.rejects(gate.checkSelfie('u1', jpeg, { evidence: evidence({ front: null }) }), (error) => error.code === 'ID_FRONT_REQUIRED');
  await withProfileDouble(0, async () => {
    await assert.rejects(gate.checkSelfie('u1', jpeg, { evidence: evidence(), download: async () => 'aW1n', ...answer(IDENTITY({ face_match: 'not_checked', anti_spoof: 'not_checked' })) }),
      refusedWith('VERIFICATION_CHECK_UNAVAILABLE'));
  });
});

const RULES = [
  { documentType: 'license', label: 'Practice license', labelAr: 'ترخيص مزاولة المهنة', scope: 'provider_type' },
  { documentType: 'syndicate_card', label: 'Syndicate card', labelAr: 'كارنيه النقابة', scope: 'provider_type' },
];
const DOC = (over = {}) => ({ version: 't14d-doc-v2', quality: 'pass', ocr: 'pass', suggestedKey: 'license', nameMatch: 'pass', issues: [], ...over });

test('a provider document is accepted with what was found, and refused with the reason when it has a problem', async () => {
  const { fetchImpl, calls } = answer(DOC({ fields: { documentNumber: '12345', expiresAt: '2031-01-01' } }));
  const check = await gate.checkProviderDocument(pdf, { target: RULES[0], rules: RULES, fullName: 'Mona Ali' }, { fetchImpl });
  assert.equal(calls[0].path, '/v1/document-advisory');
  assert.deepEqual(calls[0].body.candidates.map((c) => c.key), ['license', 'syndicate_card']);
  assert.equal(calls[0].body.mimeType, 'application/pdf');
  assert.deepEqual({ ...check, assessedAt: undefined, expiresAtRead: undefined }, { quality: 'pass', ocr: 'pass', nameMatch: 'pass', matchedType: 'license', documentNumberRead: true, assessedAt: undefined, expiresAtRead: undefined });

  await assert.rejects(gate.checkProviderDocument(jpeg, { target: RULES[0], rules: RULES }, answer(DOC({ quality: 'review', issues: ['cut_off'] }))), refusedWith('DOCUMENT_REJECTED', ['cut_off']));
  await assert.rejects(gate.checkProviderDocument(jpeg, { target: RULES[0], rules: RULES }, answer(DOC({ ocr: 'review' }))), refusedWith('DOCUMENT_REJECTED', ['unreadable']));
  // No text at all and a failing photo (a portrait, a landscape): not a document, rather than "blurry"
  await assert.rejects(gate.checkProviderDocument(jpeg, { target: RULES[0], rules: RULES }, answer(DOC({ quality: 'review', issues: ['blurry'], ocr: 'review' }))), refusedWith('DOCUMENT_REJECTED', ['not_document']));
  await assert.rejects(gate.checkIdPhoto(jpeg, 'national_id_front', answer({ ...ID_PASS, quality: 'review', issues: ['blurry'], ocr: 'review' })), refusedWith('IDENTITY_DOCUMENT_REJECTED', ['not_document']));
  await assert.rejects(gate.checkProviderDocument(jpeg, { target: RULES[0], rules: RULES }, answer(DOC({ suggestedKey: 'syndicate_card' }))),
    (error) => refusedWith('DOCUMENT_REJECTED', ['wrong_document'])(error) && error.detectedDocument.labelAr === 'كارنيه النقابة');
  await assert.rejects(gate.checkProviderDocument(jpeg, { target: RULES[0], rules: RULES }, answer(DOC({ fields: { expiresAt: '2019-02-01' } }))), refusedWith('DOCUMENT_REJECTED', ['expired']));
  // a PDF the service cannot read (PDF scanning off) is not a pass
  await assert.rejects(gate.checkProviderDocument(pdf, { target: RULES[0], rules: RULES }, answer(DOC({ quality: 'not_checked', ocr: 'unavailable' }))), refusedWith('VERIFICATION_CHECK_UNAVAILABLE'));
});

// --------------------------------------------------------------------------- submission

const withDocs = async (docs, profile, work) => {
  const original = { findOne: UserDocument.findOne, updateOne: UserDocument.updateOne, pFindOne: PatientProfile.findOne };
  const updates = [];
  UserDocument.findOne = (filter) => ({ lean: async () => docs.find((d) => String(d._id) === String(filter._id)) || null });
  UserDocument.updateOne = async (filter, update) => { updates.push({ filter, update }); return { modifiedCount: 1 }; };
  PatientProfile.findOne = () => ({ select: () => ({ lean: async () => profile }) });
  try { return await work(updates); } finally { UserDocument.findOne = original.findOne; UserDocument.updateOne = original.updateOne; PatientProfile.findOne = original.pFindOne; }
};
const ids = { idDocumentId: 'f', selfieDocumentId: 's' };

test('submission: a card that says another birth date or gender stops with the card value to fix the profile', async () => {
  const profile = { fullName: 'Khaled Mahmoud', dateOfBirth: new Date('1991-05-15T00:00:00Z'), gender: 'male' };
  const front = { ...evidence().front, cardRead: { birthDate: new Date('1990-05-15T00:00:00Z'), gender: 'male' } };
  const selfie = { _id: 's', documentType: 'profile_photo', evidenceSha256: 'b'.repeat(64), identityCheck: { ...gate.bound && {}, frontSha: 'a'.repeat(64), backSha: null, fullName: profile.fullName, birthDate: '1991-05-15', outcome: 'passed' } };
  await withDocs([front, selfie], profile, async () => {
    await assert.rejects(gate.prepareSubmission('u1', ids), (error) => refusedWith('VERIFICATION_REJECTED', ['birth_mismatch'])(error) && error.retake === 'profile' && error.cardBirthDate === '1990-05-15');
  });
  const female = { ...profile, dateOfBirth: new Date('1990-05-15T00:00:00Z'), gender: 'female' };
  await withDocs([front, { ...selfie, identityCheck: { ...selfie.identityCheck, birthDate: '1990-05-15' } }], female, async () => {
    await assert.rejects(gate.prepareSubmission('u1', ids), (error) => refusedWith('VERIFICATION_REJECTED', ['gender_mismatch'])(error) && error.cardGender === 'male');
  });
});

test('submission: a birth date saved at Cairo midnight is the same day as the card', async () => {
  assert.equal(gate.sameDay('1990-05-15', new Date('1990-05-14T21:00:00Z')), true);
  assert.equal(gate.sameDay('1990-05-15', new Date('1990-05-15T00:00:00Z')), true);
  assert.equal(gate.sameDay('1990-05-15', new Date('1990-05-13T21:00:00Z')), false);
});

test('submission: photos uploaded before the checks existed are checked now; a stale face check runs again', async () => {
  const profile = { fullName: 'Khaled Mahmoud', dateOfBirth: new Date('1990-05-15T00:00:00Z'), gender: 'male' };
  const front = { _id: 'f', documentType: 'national_id_front', evidenceSha256: 'a'.repeat(64), mimeType: 'image/jpeg' };
  const selfie = { _id: 's', documentType: 'profile_photo', evidenceSha256: 'b'.repeat(64), identityCheck: { frontSha: 'old', outcome: 'passed' } };
  await withProfileDouble(0, async () => {
    await withDocs([front, selfie], profile, async (updates) => {
      const { fetchImpl, calls } = answer(ID_PASS, IDENTITY());
      await gate.prepareSubmission('u1', ids, { fetchImpl, download: async () => 'aW1n' });
      assert.deepEqual(calls.map((c) => c.path), ['/v1/document-advisory', '/v1/identity']);
      assert.equal(updates[0].update.$set.identityPreflight.quality, 'pass');
      assert.equal(updates[1].update.$set.identityCheck.frontSha, 'a'.repeat(64));
    });
  });
});

test('submission: the face-check result goes with the submission; a changed photo means send again', () => {
  const profile = { fullName: 'Khaled Mahmoud', dateOfBirth: new Date('1990-05-15T00:00:00Z') };
  const idDoc = evidence().front;
  const check = { version: 't14b-ai-v1', checks: CHECKS(), recommendation: 'prechecks_passed', frontSha: idDoc.evidenceSha256, backSha: null, fullName: profile.fullName, birthDate: '1990-05-15' };
  const ai = gate.submissionAi({ profile, idDoc, backDoc: null, selfieDoc: { identityCheck: check } });
  assert.equal(ai.state, 'completed');
  assert.equal(ai.consentVersion, 't14b-ai-v1');
  assert.equal(ai.result.recommendation, 'prechecks_passed');
  assert.throws(() => gate.submissionAi({ profile, idDoc, backDoc: null, selfieDoc: { identityCheck: { ...check, frontSha: 'x' } } }), (error) => error.code === 'VERIFICATION_CHANGED');
  process.env.VERIFICATION_AI_REQUIRED = 'false';
  assert.equal(gate.submissionAi({ profile, idDoc, backDoc: null, selfieDoc: {} }), undefined);
});

test('only fixed codes and the person\'s own card values reach the app', () => {
  const error = Object.assign(new Error('x'), { statusCode: 400, issues: ['glare', 'Glare!', 'x'.repeat(80), 'glare'], retake: 'selfie', attemptsLeft: 2, cardBirthDate: '1990-05-15', cardGender: 'male', detectedDocument: { key: 'license', label: 'Practice license', labelAr: 'ترخيص', extra: 'no' }, secret: 'no' });
  assert.deepEqual(publicCheckFields(error), { issues: ['glare'], retake: 'selfie', attemptsLeft: 2, cardBirthDate: '1990-05-15', cardGender: 'male', detectedDocument: { key: 'license', label: 'Practice license', labelAr: 'ترخيص' } });
  assert.deepEqual(publicCheckFields({ statusCode: 500, issues: ['glare'] }), {});
  assert.deepEqual(publicCheckFields(gate.unavailableError()), {});
});

test('the upload answer keeps the code when the check is unavailable', async () => {
  const servicePath = require.resolve('../src/services/document.service');
  const service = require(servicePath);
  const original = service.saveUserDocumentToR2;
  service.saveUserDocumentToR2 = async () => { throw gate.unavailableError(); };
  const controllerPath = require.resolve('../src/controllers/document.controller');
  delete require.cache[controllerPath];
  const { uploadDocument } = require(controllerPath);
  const reply = {};
  const res = { status(code) { reply.status = code; return this; }, json(body) { reply.body = body; return this; } };
  const quiet = console.error; console.error = () => {};
  try { await uploadDocument({ body: { documentType: 'national_id_front' }, file: jpeg, user: { _id: 'u', role: 'patient' } }, res); }
  finally { console.error = quiet; service.saveUserDocumentToR2 = original; delete require.cache[controllerPath]; }
  assert.equal(reply.status, 503);
  assert.equal(reply.body.code, 'VERIFICATION_CHECK_UNAVAILABLE');
});
