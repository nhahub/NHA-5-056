/**
 * Verifies separation between Phase 1 (general provider registration & approval)
 * and Phase 3/4 (service-specific practical assessments and qualification).
 *
 * Run with: node --test tests/provider-approval-separation.test.js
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
const PROF_ID = ID(10);
const APP_ID = ID(20);
const PROVIDER_ID = ID(30);
const STAFF_ID = ID(40);

function chain(value) {
  return {
    select() { return this; },
    populate() { return this; },
    sort() { return this; },
    lean: async () => JSON.parse(JSON.stringify(value)),
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
}

function makeVerificationService({ professions = [], documents = [], interviews = [] } = {}) {
  return load('../src/services/verificationService.js', {
    'mongoose': { trusted: (value) => value }, // queries are mocked in these unit tests
    '../models/professionModel': { find: () => chain(professions) },
    '../models/providerDocumentModel': { find: () => chain(documents) },
    '../models/interviewModel': { find: () => chain(interviews) },
  });
}

const profession = {
  _id: PROF_ID,
  code: 'nurse',
  nameAr: 'تمريض منزلي',
  nameEn: 'Home Nursing',
  documentRequirements: [
    { key: 'national_id', legacyType: 'national_id', nameAr: 'البطاقة', nameEn: 'National ID', required: true },
    { key: 'license', legacyType: 'license', nameAr: 'ترخيص مزاولة', nameEn: 'Practice License', required: true },
    { key: 'experience', legacyType: 'experience', nameAr: 'شهادة خبرة', nameEn: 'Experience Certificate', required: true },
  ],
  verification: { interviewRequired: true, documentReviewRequired: true },
};

const approvedDocs = [
  { applicationId: APP_ID, requirementKey: 'national_id', documentType: 'national_id', status: 'approved' },
  { applicationId: APP_ID, requirementKey: 'license', documentType: 'license', status: 'approved' },
  { applicationId: APP_ID, requirementKey: 'experience', documentType: 'experience', status: 'approved' },
];

test('general review excludes Skills: Pending and assessment_open and unlocks approval when docs and interview pass', async () => {
  const verificationService = makeVerificationService({
    professions: [profession],
    documents: approvedDocs,
    interviews: [
      { applicationId: APP_ID, status: 'completed', result: 'passed' },
      // Even if a stale/open interview row exists alongside a passed interview, assessment_open is never emitted
      { applicationId: APP_ID, status: 'scheduled', result: 'pending' },
    ],
  });

  const review = verificationService.reviewOf({
    profession,
    documents: approvedDocs,
    interviews: [
      { applicationId: APP_ID, status: 'completed', result: 'passed' },
      { applicationId: APP_ID, status: 'scheduled', result: 'pending' },
    ],
  });

  assert.equal(Object.hasOwn(review.verification, 'skills'), false);
  assert.deepEqual(review.verification, {
    identity: 'verified',
    license: 'verified',
    experience: 'verified',
    interview: 'verified',
  });
  assert.equal(review.blockers.includes('assessment_open'), false);
  assert.deepEqual(review.blockers, []);
  assert.equal(review.interviewRequired, true);
  assert.equal(review.interviewPassed, true);

  const { reviews } = await verificationService.reviewsFor([{ _id: APP_ID, providerId: PROVIDER_ID, professionId: PROF_ID }]);
  assert.deepEqual(reviews.get(APP_ID).blockers, []);
});

test('general review enforces legitimate registration blockers without practical exam requirements', () => {
  const verificationService = makeVerificationService();

  const missingInterview = verificationService.reviewOf({
    profession,
    documents: approvedDocs,
    interviews: [{ status: 'scheduled', result: 'pending' }],
  });
  assert.equal(missingInterview.verification.identity, 'verified');
  assert.equal(missingInterview.verification.license, 'verified');
  assert.equal(missingInterview.verification.experience, 'verified');
  assert.equal(missingInterview.verification.interview, 'pending');
  assert.deepEqual(missingInterview.blockers, ['interview_not_passed']);

  const pendingDoc = verificationService.reviewOf({
    profession,
    documents: [
      approvedDocs[0],
      { requirementKey: 'license', documentType: 'license', status: 'pending' },
      approvedDocs[2],
    ],
    interviews: [{ status: 'completed', result: 'passed' }],
  });
  assert.equal(pendingDoc.verification.license, 'pending');
  assert.deepEqual(pendingDoc.blockers, ['document_pending:license']);

  const noInterviewProf = {
    ...profession,
    verification: { interviewRequired: false, documentReviewRequired: true },
  };
  const noInterviewReady = verificationService.reviewOf({
    profession: noInterviewProf,
    documents: approvedDocs,
    interviews: [],
  });
  assert.equal(noInterviewReady.verification.interview, 'not_required');
  assert.deepEqual(noInterviewReady.blockers, []);
});

test('providerApplicationService.approve succeeds without service assessments and rejects when interview is not passed', async () => {
  let appRecord = {
    _id: APP_ID,
    providerId: PROVIDER_ID,
    professionId: PROF_ID,
    status: 'interview_required',
    reviewedAt: new Date(),
    populate: async () => appRecord,
  };
  let providerApproved = null;
  let interviewResult = 'passed';

  const service = load('../src/services/providerApplicationService.js', {
    'mongoose': { trusted: (v) => v, startSession: async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }) },
    '../utils/inTransaction': async (fn) => fn(null),
    '../models/providerApplicationModel': {
      findOne: async () => appRecord,
      findOneAndUpdate: async (_q, u) => {
        appRecord = { ...appRecord, ...u.$set, populate: async () => appRecord };
        return appRecord;
      },
    },
    '../models/providerProfileModel': {
      updateOne: async (_q, u) => {
        providerApproved = u.$set.isApproved;
        return { matchedCount: 1 };
      },
    },
    '../models/providerDocumentModel': {
      find: () => chain(approvedDocs),
    },
    '../models/interviewModel': {
      find: () => chain([{ applicationId: APP_ID, status: 'completed', result: interviewResult }]),
    },
    '../models/practicalExamModel': {
      find: () => { throw new Error('General approval must not depend on PracticalExam'); },
    },
    '../models/providerServiceAccessModel': {
      find: () => chain([]),
      distinct: () => { throw new Error('General approval must not query approved ProviderServiceAccess'); },
    },
    '../models/serviceCatalogModel': { find: () => chain([]) },
    '../models/professionModel': { find: () => chain([profession]) },
    './auditService': { record: async () => {} },
    './notificationService': {
      notifyProvider: async () => {},
      eventKey: (...parts) => parts.join(':'),
    },
    './sessionRevocationService': { revokeUserSessions: async () => {} },
    './verificationService': makeVerificationService({
      professions: [profession],
      documents: approvedDocs,
      interviews: [{ applicationId: APP_ID, status: 'completed', result: 'passed' }],
    }),
  });

  // First verify an unpassed interview blocks approval cleanly
  interviewResult = 'pending';
  const unpassedService = load('../src/services/providerApplicationService.js', {
    'mongoose': { trusted: (v) => v, startSession: async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }) },
    '../utils/inTransaction': async (fn) => fn(null),
    '../models/providerApplicationModel': { findOne: async () => appRecord },
    '../models/providerProfileModel': {},
    '../models/providerDocumentModel': { find: () => chain(approvedDocs) },
    '../models/interviewModel': { find: () => chain([{ applicationId: APP_ID, status: 'scheduled', result: 'pending' }]) },
    '../models/practicalExamModel': {},
    '../models/providerServiceAccessModel': {},
    '../models/serviceCatalogModel': {},
    '../models/professionModel': {},
    './auditService': { record: async () => {} },
    './notificationService': { notifyProvider: async () => {}, eventKey: () => 'k' },
    './sessionRevocationService': {},
    './verificationService': makeVerificationService({
      professions: [profession],
      documents: approvedDocs,
      interviews: [{ applicationId: APP_ID, status: 'scheduled', result: 'pending' }],
    }),
  });
  await assert.rejects(
    unpassedService.approve({ staff: { _id: STAFF_ID } }, APP_ID),
    (err) => err.code === 'NOT_READY_TO_APPROVE' && Array.isArray(err.details) && err.details.includes('interview_not_passed') && !err.details.includes('assessment_open'),
  );

  // Now verify passed interview enables approval without any practical exam or service access
  const approved = await service.approve({ staff: { _id: STAFF_ID } }, APP_ID);
  assert.equal(approved.status, 'approved');
  assert.equal(providerApproved, true);
});


test('confirmed interview keeps approval blocked until a real passed outcome', () => {
  const service = makeVerificationService();
  for (const status of ['scheduled','confirmed']) {
    const review = service.reviewOf({ profession, documents: approvedDocs, interviews: [{ status, result: 'pending' }] });
    assert.equal(review.interviewPassed, false);
    assert.deepEqual(review.blockers, ['interview_not_passed']);
  }
  const result = service.reviewOf({ profession, documents: approvedDocs, interviews: [{ status: 'completed', result: 'passed' }] });
  assert.equal(result.interviewPassed, true);
  assert.deepEqual(result.blockers, []);
});

test('admin can record a confirmed interview outcome after its scheduled time and cannot overwrite a completed result', async () => {
  const ctx = { staff: { _id: STAFF_ID } };
  let interview = { _id: ID(50), status: 'confirmed', result: 'pending', scheduledAt: new Date(Date.now()-60000), populate: async () => {} };
  const app = { _id: APP_ID, providerId: PROVIDER_ID, status: 'interview_required' };
  const service = load('../src/services/assessmentService.js', {
    '../models/providerApplicationModel': {},
    '../models/interviewModel': {
      findOne: async (filter) => filter.applicationId === APP_ID && filter._id === interview._id ? interview : null,
      findOneAndUpdate: async (filter, changes) => {
        if (filter.status !== interview.status || filter.result !== interview.result) return null;
        interview = { ...interview, ...changes };
        return interview;
      },
    },
    '../models/practicalExamModel': {},
    '../utils/inTransaction': async (fn) => fn(null),
    './auditService': { record: async () => {} },
    './notificationService': { notifyProvider: async () => {}, eventKey: () => 'test' },
    './providerApplicationService': { findSubmitted: async () => app, populateReviewer: {} },
    '../validators/assessmentValidator': {},
  });
  const saved = await service.interviews.update(ctx, APP_ID, interview._id, {status:'completed',result:'passed',notes:' Result recorded '});
  assert.equal(saved.status,'completed');
  assert.equal(saved.result,'passed');
  assert.equal(saved.notes,'Result recorded');
  await assert.rejects(service.interviews.update(ctx, APP_ID, interview._id, {status:'completed',result:'failed'}), /already completed/);
  interview = { ...interview, status:'confirmed', result:'pending', scheduledAt:new Date(Date.now()+60000) };
  await assert.rejects(service.interviews.update(ctx, APP_ID, interview._id, {status:'completed',result:'passed'}), /before its scheduled time/);
});
