/**
 * Feature 13 (Admin side): the patient detail (photo, language, masked emergency contact), the private medical
 * section behind its own permission (every read audited, reviews tied to the exact content), and suspending or
 * reactivating patient and provider accounts with a reason in the audit log.
 *
 * Database models are replaced by small in-memory stand-ins: no MongoDB, no Atlas, no R2 credentials needed.
 * Run with: npm run test:patients
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

function load(file, overrides = {}) {
  const f = path.resolve(__dirname, file);
  const m = new Module(f, module);
  m.filename = f;
  m.paths = Module._nodeModulePaths(path.dirname(f));
  const req = m.require.bind(m);
  m.require = (n) => (Object.hasOwn(overrides, n) ? overrides[n] : req(n));
  m._compile(fs.readFileSync(f, 'utf8'), f);
  return m.exports;
}

const ID = (n) => String(n).padStart(24, '0');
const PATIENT = ID(1), USER = ID(2), STAFF = ID(3), APPLICATION = ID(4), PROVIDER = ID(5), PROVIDER_USER = ID(6);

function query(value) {
  const q = {
    select() { return q; }, populate() { return q; }, sort() { return q; }, skip() { return q; }, limit() { return q; },
    lean: async () => (value === undefined ? null : JSON.parse(JSON.stringify(value))),
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return q;
}

const ctx = { staff: { _id: STAFF, name: 'Dr. Hala' }, ip: '127.0.0.1' };

function patientService({ profile, user = { _id: USER, role: 'patient', isActive: true }, updateMatched = 1 } = {}) {
  const audits = [];
  const updates = [];
  const state = { profile };
  const service = load('../src/services/patientService.js', {
    '../models/patientProfileModel': {
      findById: () => query(state.profile),
      updateOne: async (filter, update) => {
        updates.push({ model: 'PatientProfile', filter, update });
        if (!updateMatched) return { matchedCount: 0 };
        state.profile.healthInfo.review = update.$set['healthInfo.review'];
        return { matchedCount: 1 };
      },
    },
    '../models/patientVerificationModel': { find: () => query([]) },
    '../models/userModel': {
      findById: () => query(user),
      updateOne: async (filter, update) => { updates.push({ model: 'User', filter, update }); return { matchedCount: 1 }; },
    },
    './auditService': { record: async (c, action, details) => { audits.push({ action, ...details }); } },
    './r2.service': { resolveDocumentUrl: async (key) => ({ url: `https://signed.example/${encodeURIComponent(key)}` }) },
  });
  return { service, audits, updates, state };
}


const health = () => ({
  careNeeds: ['wound_care', 'elderly_care'], conditions: [], chronicDiseases: ['Diabetes'], currentProblems: '', specialCareNeeds: '',
  surgeries: [], allergies: ['Penicillin'], medications: ['Metformin 500'], mobility: { level: 'wheelchair', notes: '' }, notes: '',
  none: {}, shareWithProviders: true, updatedAt: '2026-12-01T10:00:00.000Z',
});

test('patient detail: photo link, language, masked emergency phone; the medical flag follows the permission', async () => {
  const profile = {
    _id: PATIENT, userId: { _id: USER, phone: '+201012345678', isActive: true }, fullName: 'Mona Adel', gender: 'female', identityStatus: 'verified',
    dateOfBirth: '1980-05-01', location: { governorate: 'Alexandria', city: 'Smouha' }, photoKey: `avatars/patients/${PATIENT}/a.webp`,
    preferredLanguage: 'ar', emergencyContact: { name: 'Ali Adel', relation: 'son', phone: '+201112223334' }, healthInfo: { ...health(), updatedAt: '2026-12-01T10:00:00.000Z' },
  };
  const { service } = patientService({ profile });
  const withMedical = await service.detail(PATIENT, { canSeeMedical: true });
  assert.equal(withMedical.location.area, 'Smouha'); // the Client app writes both area and city
  assert.equal(withMedical.preferredLanguage, 'ar');
  assert.deepEqual(withMedical.emergencyContact, { name: 'Ali Adel', relation: 'son', phoneMasked: '+2011*****334' });
  assert.match(withMedical.photoUrl, /^https:\/\/signed\.example\//);
  assert.equal(JSON.stringify(withMedical).includes('photoKey'), false);
  assert.deepEqual(withMedical.medical, { provided: true, updatedAt: '2026-12-01T10:00:00.000Z', canView: true });
  assert.equal((await service.detail(PATIENT)).medical.canView, false);
  assert.equal(JSON.stringify(await service.detail(PATIENT)).includes('Penicillin'), false); // the detail never carries medical content
});

test('medical section: every read is audited; care needs come with their names in both languages', async () => {
  const { service, audits } = patientService({ profile: { _id: PATIENT, healthInfo: health() } });
  const first = await service.medical(ctx, PATIENT);
  await service.medical(ctx, PATIENT);
  assert.deepEqual(audits.map((a) => a.action), ['patient.medical_viewed', 'patient.medical_viewed']);
  assert.equal(audits[0].targetModel, 'PatientProfile');
  assert.equal(first.provided, true);
  assert.deepEqual(first.medical.careNeeds.map((need) => need.code), ['wound_care', 'elderly_care']);
  assert.ok(first.medical.careNeeds.every((need) => need.nameAr && need.nameEn));
  assert.equal(first.medical.source, 'patient');
  assert.equal(first.medical.review, null);
  const empty = await patientService({ profile: { _id: PATIENT } }).service.medical(ctx, PATIENT);
  assert.deepEqual(empty, { provided: false, medical: null });
});

test('medical review: vouches for the content as read, and refuses when the patient changed it meanwhile', async () => {
  const { medicalDigest } = require('../src/utils/medicalDigest');
  const ok = patientService({ profile: { _id: PATIENT, healthInfo: health() } });
  const answer = await ok.service.reviewMedical(ctx, PATIENT, { note: 'Checked with the discharge letter' });
  const write = ok.updates.find((u) => u.model === 'PatientProfile');
  assert.equal(write.filter['healthInfo.updatedAt'], '2026-12-01T10:00:00.000Z'); // compare-and-set on what was read
  assert.equal(write.update.$set['healthInfo.review'].digest, medicalDigest(health()));
  assert.equal(write.update.$set['healthInfo.review'].byName, 'Dr. Hala');
  assert.ok(ok.audits.some((a) => a.action === 'patient.medical_reviewed'));
  assert.equal(answer.medical.source, 'reviewed');
  assert.equal(answer.medical.review.current, true);

  await assert.rejects(patientService({ profile: { _id: PATIENT, healthInfo: health() }, updateMatched: 0 }).service.reviewMedical(ctx, PATIENT, {}), { statusCode: 409 });
  await assert.rejects(patientService({ profile: { _id: PATIENT } }).service.reviewMedical(ctx, PATIENT, {}), { statusCode: 409 });
  await assert.rejects(ok.service.reviewMedical(ctx, PATIENT, { note: 'x'.repeat(501) }), { statusCode: 400 });

  // a later edit by the patient outdates the review without anyone touching it
  const edited = patientService({ profile: { _id: PATIENT, healthInfo: { ...health(), allergies: ['Latex'], review: write.update.$set['healthInfo.review'] } } });
  const after = await edited.service.medical(ctx, PATIENT);
  assert.equal(after.medical.source, 'patient');
  assert.equal(after.medical.review.current, false);
});

test('patient account: suspend and reactivate with a reason, only for patient accounts, audited', async () => {
  const run = (user, body) => {
    const t = patientService({ profile: { _id: PATIENT, userId: USER }, user });
    t.service.detail = async () => 'DETAIL';
    return { ...t, result: t.service.setAccountActive(ctx, PATIENT, body) };
  };
  await assert.rejects(run(undefined, { active: 'no', reason: 'Repeated abuse' }).result, { statusCode: 400 });
  await assert.rejects(run(undefined, { active: false, reason: 'bad' }).result, { statusCode: 400 });
  await assert.rejects(run({ _id: USER, role: 'provider', isActive: true }, { active: false, reason: 'Repeated abuse' }).result, { statusCode: 404 });
  await assert.rejects(run({ _id: USER, role: 'patient', isActive: false }, { active: false, reason: 'Repeated abuse' }).result, { statusCode: 409 });

  const suspend = run({ _id: USER, role: 'patient', isActive: true }, { active: false, reason: '  Repeated verbal abuse (case 12)  ' });
  assert.equal(await suspend.result, 'DETAIL');
  const write = suspend.updates.find((u) => u.model === 'User');
  assert.deepEqual(write.filter, { _id: USER, role: 'patient' });
  assert.deepEqual(write.update, { $set: { isActive: false } });
  assert.deepEqual(suspend.audits[0], { action: 'patient.account_suspended', target: PATIENT, targetModel: 'PatientProfile', meta: { reason: 'Repeated verbal abuse (case 12)', status: 'suspended' } });

  const reactivate = run({ _id: USER, role: 'patient', isActive: false }, { active: true, reason: 'Investigation found no violation' });
  await reactivate.result;
  assert.equal(reactivate.audits[0].action, 'patient.account_reactivated');
});

test('provider account: suspend and reactivate from the application, audited on the provider profile', async () => {
  const audits = [];
  const writes = [];
  const service = (application, provider, user) => {
    const s = load('../src/services/providerApplicationService.js', {
      '../models/providerApplicationModel': { findById: () => query(application) },
      '../models/providerProfileModel': { findById: () => query(provider) },
      '../models/userModel': { findById: () => query(user), updateOne: async (filter, update) => { writes.push({ filter, update }); return { matchedCount: 1 }; } },
      './auditService': { record: async (c, action, details) => { audits.push({ action, ...details }); } },
    });
    s.detail = async () => 'DETAIL';
    return s;
  };
  const body = { active: false, reason: 'Fraud confirmed in case 77' };
  await assert.rejects(service(null, null, null).setAccountActive(ctx, APPLICATION, body), { statusCode: 404 });
  await assert.rejects(service({ providerId: PROVIDER }, null, null).setAccountActive(ctx, APPLICATION, body), { statusCode: 404 });
  await assert.rejects(service({ providerId: PROVIDER }, { _id: PROVIDER, userId: PROVIDER_USER }, { _id: PROVIDER_USER, role: 'patient', isActive: true }).setAccountActive(ctx, APPLICATION, body), { statusCode: 404 });
  const ok = service({ providerId: PROVIDER }, { _id: PROVIDER, userId: PROVIDER_USER }, { _id: PROVIDER_USER, role: 'provider', isActive: true });
  assert.equal(await ok.setAccountActive(ctx, APPLICATION, body), 'DETAIL');
  assert.deepEqual(writes[0], { filter: { _id: PROVIDER_USER, role: 'provider' }, update: { $set: { isActive: false } } });
  assert.deepEqual(audits[0], { action: 'provider.account_suspended', target: PROVIDER, targetModel: 'ProviderProfile', meta: { reason: 'Fraud confirmed in case 77', status: 'suspended' } });
});

test('routes: the medical section needs the medical permission on top of patients; the audit log accepts the new actions', () => {
  const stack = [];
  const fakeRouter = { param() {}, use(...handlers) { stack.push({ method: 'use', path: '', handlers }); } };
  for (const method of ['get', 'post', 'patch', 'delete']) fakeRouter[method] = (p, ...handlers) => stack.push({ method, path: p, handlers });
  const guard = (area) => Object.assign(() => {}, { area });
  load('../src/routes/patientRoutes.js', {
    express: { Router: () => fakeRouter },
    '../middlewares/authenticate': { protect: Object.assign(() => {}, { area: 'login' }) },
    '../middlewares/authorize': { requirePermission: guard },
    '../controllers/patientController': new Proxy({}, { get: (t, name) => Object.assign(() => {}, { handler: name }) }),
    '../validators/patientValidator': { listPatients: () => {} },
    '../validators/common': { checkIdParam: () => {} },
  });
  const areas = (method, p) => stack.find((r) => r.method === method && r.path === p).handlers.map((h) => h.area).filter(Boolean);
  assert.deepEqual(stack.find((r) => r.method === 'use').handlers.map((h) => h.area), ['login', 'patients']);
  assert.deepEqual(areas('get', '/:id/medical'), ['medical']);
  assert.deepEqual(areas('post', '/:id/medical/review'), ['medical']);
  assert.deepEqual(areas('patch', '/:id/account'), []); // 'patients' (router level) is enough to suspend
  const { AUDIT_ACTIONS } = require('../src/constants/audit');
  for (const action of ['patient.account_suspended', 'patient.account_reactivated', 'provider.account_suspended', 'provider.account_reactivated', 'patient.medical_viewed', 'patient.medical_reviewed']) {
    assert.ok(AUDIT_ACTIONS.includes(action), action);
  }
  const { PERMISSIONS } = require('../src/constants/roles');
  assert.ok(PERMISSIONS.includes('medical'));
});
