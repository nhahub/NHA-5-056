// Feature 13: advanced patient profile, private medical section, care information for providers, matching and
// two-way reporting. Pure rules run as they are; database calls are replaced by small in-memory stand-ins, so the
// suite needs no MongoDB and never touches Atlas.
const { test } = require('node:test');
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
const PATIENT_USER = ID(1), PATIENT = ID(2), PROVIDER_USER = ID(3), PROVIDER = ID(4), BOOKING = ID(5), OTHER = ID(6);

// A Mongoose-like query: chainable, awaitable, and .lean() gives a plain copy
function query(value) {
  const plain = () => (value && typeof value.toObject === 'function' ? value.toObject() : value);
  const q = {
    select() { return q; }, populate() { return q; }, sort() { return q; }, skip() { return q; }, limit() { return q; },
    lean: async () => (Array.isArray(value) ? value.map((v) => (v?.toObject ? v.toObject() : v)) : plain()),
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); },
  };
  return q;
}

function profileDoc(fields = {}) {
  const doc = {
    _id: PATIENT, userId: PATIENT_USER, fullName: 'Mona Adel', identityStatus: 'none', location: {}, saves: 0,
    async save() { this.saves += 1; return this; },
    toObject() { const { save, toObject, saves, ...rest } = this; return JSON.parse(JSON.stringify(rest)); },
    ...fields,
  };
  return doc;
}

function profileService({ doc = profileDoc(), booking = null, provider = { _id: PROVIDER }, bookingExists = false } = {}) {
  const PatientProfile = {
    findOne: () => query(doc),
    findById: () => query(doc),
    create: async (data) => Object.assign(doc, data),
    updateOne: async () => ({ matchedCount: 1 }),
  };
  const service = load('../src/services/patientProfile.service.js', {
    '../models/PatientProfile': PatientProfile,
    '../models/Booking': { Booking: { findOne: () => query(booking), exists: async () => bookingExists } },
    '../models/ProviderProfile': { findOne: () => query(provider) },
    './r2.service': { putObject: async () => {}, deleteObject: async () => {}, createDownloadUrl: async () => 'https://signed.example/photo' },
    '../utils/avatarImage': { normalizeAvatar: async () => Buffer.from('x') },
    '../utils/localFileUrl': { publicBase: () => 'http://api.test' },
  });
  return { service, doc };
}

const patientUser = { _id: PATIENT_USER, role: 'patient', phone: '+201012345678', email: 'mona@example.test' };

// ---------- completion ----------

test('completion weighs to 100, lists what is missing and which items a booking needs', () => {
  const { service } = profileService();
  assert.equal(service.COMPLETION_ITEMS.reduce((sum, item) => sum + item.weight, 0), 100);
  const empty = service.completionOf({}, {}, null);
  assert.equal(empty.percent, 0);
  assert.deepEqual(empty.requiredMissing, ['fullName', 'dateOfBirth', 'gender', 'governorate', 'area']);

  const full = service.completionOf(
    {
      photoUrl: '/api/profiles/patient-photo/x', fullName: 'Mona Adel', dateOfBirth: '1980-05-01', gender: 'female', preferredLanguage: 'ar',
      location: { governorate: 'Alexandria', area: 'Smouha', street: '14 Fawzy Moaz' }, emergencyContact: { name: 'Ali', phone: '+201112223334' },
    },
    patientUser,
    { careNeeds: ['wound_care'], allergies: [], none: { allergies: true }, medications: ['Metformin 500'] },
  );
  assert.equal(full.percent, 100);
  assert.deepEqual(full.missing, []);
  // "none" ticked counts as an answer; nothing written and nothing ticked does not
  const unanswered = service.completionOf({}, {}, { careNeeds: [], allergies: [], medications: [] });
  assert.ok(unanswered.missing.includes('medicalBackground'));
});

// ---------- personal details ----------

test('date of birth: at least 16, never in the future, and locked once identity is verified', async () => {
  const { service } = profileService();
  const young = new Date(); young.setFullYear(young.getFullYear() - 15);
  await assert.rejects(service.updatePersonal(patientUser, { dateOfBirth: young.toISOString() }), { code: 'UNDER_MINIMUM_AGE', field: 'dateOfBirth' });
  await assert.rejects(service.updatePersonal(patientUser, { dateOfBirth: '2999-01-01' }), { code: 'VALIDATION_ERROR', field: 'dateOfBirth' });

  const locked = profileService({ doc: profileDoc({ identityStatus: 'verified', dateOfBirth: new Date('1980-05-01') }) }).service;
  await assert.rejects(locked.updatePersonal(patientUser, { fullName: 'Someone Else' }), { code: 'PROFILE_LOCKED', field: 'fullName' });
  await assert.rejects(locked.updatePersonal(patientUser, { dateOfBirth: '1981-05-01' }), { code: 'PROFILE_LOCKED', field: 'dateOfBirth' });
  // sending the same values back is not a change
  await assert.doesNotReject(locked.updatePersonal(patientUser, { fullName: 'Mona Adel', dateOfBirth: '1980-05-01T00:00:00.000Z' }));
});

test('address: governorate stored by its English name, area mirrored for older readers, parts joined into one line', async () => {
  const { service, doc } = profileService();
  const answer = await service.updatePersonal(patientUser, {
    location: { governorate: 'الإسكندرية', area: 'Smouha', street: '14 Fawzy Moaz', building: '7', floor: '3', apartment: '12', landmark: 'near the pharmacy' },
  });
  assert.equal(doc.location.governorate, 'Alexandria');
  assert.equal(doc.location.area, 'Smouha');
  assert.equal(doc.location.city, 'Smouha'); // the Admin API and older screens read city
  assert.equal(doc.location.address, '14 Fawzy Moaz، #7، 3، 12، near the pharmacy');
  assert.equal(answer.profile.location.governorateKey, 'alexandria');
  assert.equal(doc.saves, 1);
  await assert.rejects(service.updatePersonal(patientUser, { location: { governorate: 'Atlantis' } }), { code: 'VALIDATION_ERROR', field: 'location.governorate' });
});

test('emergency contact: a name and an Egyptian mobile that is not the patient\'s own', async () => {
  const { service, doc } = profileService();
  await assert.rejects(service.updatePersonal(patientUser, { emergencyContact: { name: 'Ali', phone: '01012345678' } }), { field: 'emergencyContact.phone' });
  await assert.rejects(service.updatePersonal(patientUser, { emergencyContact: { name: 'Ali' } }), { field: 'emergencyContact.phone' });
  await assert.rejects(service.updatePersonal(patientUser, { emergencyContact: { phone: '01112223334' } }), { field: 'emergencyContact.name' });
  await assert.rejects(service.updatePersonal(patientUser, { emergencyContact: { name: 'Ali', phone: '12345' } }), { field: 'emergencyContact.phone' });
  await service.updatePersonal(patientUser, { emergencyContact: { name: 'Ali Adel', relation: 'son', phone: '01112223334' } });
  assert.equal(doc.emergencyContact.name, 'Ali Adel');
  assert.match(doc.emergencyContact.phone, /1112223334$/);
});

// ---------- medical section ----------

test('medical: known care needs only (8 at most), clean lists, and "none" cannot sit next to written items', async () => {
  const { service, doc } = profileService();
  await assert.rejects(service.updateMedical(patientUser, { careNeeds: ['brain_surgery'] }), { code: 'VALIDATION_ERROR', field: 'careNeeds' });
  const nine = ['wound_care', 'injections_iv', 'vital_signs', 'elderly_care', 'post_surgery', 'catheter_tubes', 'chronic_followup', 'physiotherapy', 'neuro_rehab'];
  await assert.rejects(service.updateMedical(patientUser, { careNeeds: nine }), { field: 'careNeeds' });
  await assert.rejects(service.updateMedical(patientUser, { allergies: ['Penicillin'], none: { allergies: true } }), { field: 'none.allergies' });
  await assert.rejects(service.updateMedical(patientUser, { allergies: ['x'.repeat(81)] }), { field: 'allergies' });
  await assert.rejects(service.updateMedical(patientUser, { mobility: { level: 'flying' } }), { field: 'mobility.level' });

  const answer = await service.updateMedical(patientUser, {
    careNeeds: ['wound_care', 'wound_care', 'elderly_care'],
    allergies: ['  Penicillin ', 'penicillin', ''],
    medications: [], none: { medications: true },
    mobility: { level: 'wheelchair', notes: 'third floor, no elevator' },
  });
  assert.deepEqual(doc.healthInfo.careNeeds, ['wound_care', 'elderly_care']);
  assert.deepEqual(doc.healthInfo.allergies, ['Penicillin']);
  assert.equal(doc.healthInfo.none.medications, true);
  assert.equal(doc.healthInfo.shareWithProviders, true); // sharing with the booked provider is on until the patient turns it off
  assert.equal(answer.medical.source, 'patient');
  assert.ok(answer.completion.items.find((item) => item.key === 'medicalBackground').done);
});

test('a medical review holds only while the content is exactly what was reviewed (same digest in the Admin API)', async () => {
  const client = profileService().service;
  const admin = require('../../../admin/api/src/utils/medicalDigest.js');
  const info = {
    careNeeds: ['wound_care'], conditions: ['Anemia'], chronicDiseases: ['Type 2 diabetes'], currentProblems: 'Leg ulcer', specialCareNeeds: '',
    surgeries: [], allergies: ['Penicillin'], medications: ['Metformin 500'], mobility: { level: 'needs_help', notes: '' }, notes: 'x',
    none: { surgeries: true }, shareWithProviders: true,
  };
  assert.equal(client.medicalDigest(info), admin.medicalDigest(info));
  assert.deepEqual(client.medicalContent(info), admin.medicalContent(info));

  const reviewed = { ...info, review: { digest: admin.medicalDigest(info), at: new Date().toISOString(), byName: 'Dr. Hala' } };
  assert.equal(client.shapeMedical(reviewed).source, 'reviewed');
  // the share switch is not medical content: turning it off keeps the review
  assert.equal(client.shapeMedical({ ...reviewed, shareWithProviders: false }).source, 'reviewed');
  const edited = client.shapeMedical({ ...reviewed, allergies: ['Penicillin', 'Latex'] });
  assert.equal(edited.source, 'patient');
  assert.equal(edited.reviewOutdated, true);
});

test('care vocabulary is the same in the Client API and the Admin API', () => {
  const care = require('../src/config/patientCare.js');
  const admin = require('../../../admin/api/src/constants/careNeeds.js');
  const codes = ['wound_care', 'injections_iv', 'vital_signs', 'elderly_care', 'post_surgery', 'catheter_tubes', 'chronic_followup', 'physiotherapy', 'neuro_rehab', 'mobility_support', 'medication_management', 'mother_baby'];
  // the web form pins the same list (apps/client/web/src/features/patient-profile/lib/profile-form.mjs)
  assert.deepEqual(care.CARE_NEED_CODES, codes);
  assert.deepEqual((admin.CARE_NEEDS || []).map((need) => need.code), codes);
  assert.deepEqual(admin.MOBILITY_LEVELS, care.MOBILITY_LEVELS);
  assert.deepEqual(admin.NONE_ANSWERS, care.NONE_ANSWERS);
  for (const need of care.CARE_NEEDS) {
    assert.ok(need.nameAr && need.nameEn, need.code);
    assert.ok(need.professions.every((kind) => ['nurse', 'physiotherapist'].includes(kind)), need.code);
  }
});

// ---------- care information for the booked provider ----------

test('care information: only the provider of an active booking, only when shared, never the private notes', async () => {
  const health = {
    careNeeds: ['wound_care'], allergies: ['Penicillin'], medications: ['Metformin 500'], chronicDiseases: ['Diabetes'],
    conditions: ['Anemia'], currentProblems: 'private story', notes: 'private notes', mobility: { level: 'wheelchair', notes: '' },
    specialCareNeeds: 'Dressing twice a day', none: {}, shareWithProviders: true, updatedAt: new Date().toISOString(),
  };
  const providerUser = { _id: PROVIDER_USER, role: 'provider' };
  const run = (booking, healthInfo = health) => profileService({ doc: profileDoc({ healthInfo }), booking }).service.careInfoForProvider(providerUser, BOOKING);

  await assert.rejects(profileService().service.careInfoForProvider(providerUser, 'not-an-id'), { statusCode: 404 });
  await assert.rejects(run(null), { statusCode: 404 }); // not this provider's booking
  assert.deepEqual(await run({ _id: BOOKING, patientId: PATIENT, status: 'completed' }), { available: false, reason: 'booking_not_active' });
  assert.deepEqual(await run({ _id: BOOKING, patientId: PATIENT, status: 'confirmed' }, { ...health, shareWithProviders: false }), { available: false, reason: 'not_shared' });
  assert.deepEqual(await run({ _id: BOOKING, patientId: PATIENT, status: 'confirmed' }, null), { available: false, reason: 'not_provided' });

  for (const status of ['confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress']) {
    const answer = await run({ _id: BOOKING, patientId: PATIENT, status });
    assert.equal(answer.available, true, status);
    assert.deepEqual(Object.keys(answer.careInfo).sort(), ['allergies', 'careNeeds', 'chronicDiseases', 'medications', 'mobility', 'noAllergies', 'source', 'specialCareNeeds', 'updatedAt']);
    assert.equal(JSON.stringify(answer).includes('private'), false);
  }
});

test('patient photo: the patient, and providers who booked them; nobody else', async () => {
  const profile = { _id: PATIENT, userId: PATIENT_USER, photoKey: `avatars/patients/${PATIENT}/a.webp` };
  const providerUser = { _id: PROVIDER_USER, role: 'provider' };
  assert.equal(await profileService().service.canSeePatientPhoto({ _id: PATIENT_USER, role: 'patient' }, profile), true);
  assert.equal(await profileService().service.canSeePatientPhoto({ _id: OTHER, role: 'patient' }, profile), false);
  assert.equal(await profileService({ bookingExists: true }).service.canSeePatientPhoto(providerUser, profile), true);
  assert.equal(await profileService({ bookingExists: false }).service.canSeePatientPhoto(providerUser, profile), false);
  assert.equal(await profileService({ provider: null, bookingExists: true }).service.canSeePatientPhoto(providerUser, profile), false);
  await assert.rejects(profileService().service.photoLink({ _id: OTHER, role: 'patient' }, PATIENT), { statusCode: 404 });
});

// ---------- matching ----------

const matching = () => load('../src/services/matching.service.js');

test('text matching normalises Arabic spelling and matches whole words', () => {
  const m = matching();
  assert.equal(m.normalizeText('الإسعافات  الأوليّة للمسنّين'), m.normalizeText('الاسعافات الاوليه للمسنين'));
  assert.equal(m.containsKeyword(m.normalizeText('Daily activity support'), 'iv'), false);
  assert.equal(m.containsKeyword(m.normalizeText('IV cannula at home'), 'iv'), true);
  assert.equal(m.professionKind({ nameAr: 'تمريض منزلي' }), 'nurse');
  assert.equal(m.professionKind({ code: 'physiotherapist' }), 'physiotherapist');
});

test('a patient\'s own notes link to services by meaningful words only (not "the" or "على")', () => {
  const m = matching();
  assert.deepEqual(m.conditionWordsOf(['Type 2 diabetes', 'A slow-healing ulcer on the left foot.']), ['diabetes', 'slow-healing', 'ulcer', 'foot']);
  assert.deepEqual(m.conditionWordsOf(['مرض السكر من النوع التاني', 'والضغط عالي', 'عندي']), ['السكر', 'سكر', 'والضغط', 'ضغط']);
  const base = { governorate: null, area: null, coordinates: null, careNeeds: [], needProfessions: [] };
  const hit = (notes, service) => {
    const scored = m.scoreService(service, { professionKinds: ['nurse'], providersNearby: 1, providersTotal: 1 }, { ...base, conditionWords: m.conditionWordsOf(notes) });
    assert.equal(scored.excluded, undefined); // the service is in the list; only the reason is in question
    return scored.reasons.some((reason) => reason.code === 'mentions_condition');
  };
  assert.equal(hit(['the patient has back pain'], { nameEn: 'Elderly care for the whole day' }), false);
  assert.equal(hit(['غيار على الجرح'], { nameAr: 'جلسة على السرير' }), false);
  assert.equal(hit(['عندي السكر'], { nameAr: 'متابعة مرضى السكر في البيت' }), true);
  assert.equal(hit(['سكر'], { nameAr: 'متابعة والسكر' }), true); // with or without "ال" / "وال"
  assert.equal(hit(['back pain'], { nameEn: 'Physiotherapy for back pain' }), true);
});

test('services: fit the care needs, leave out what is not covered or has nobody nearby', () => {
  const m = matching();
  const context = { governorate: 'alexandria', area: null, coordinates: null, careNeeds: ['wound_care'], needProfessions: ['nurse'], conditionWords: [] };
  const wound = { nameEn: 'Wound dressing at home', nameAr: 'غيار على الجروح', coverageGovernorates: ['Alexandria'] };
  const fit = m.scoreService(wound, { professionKinds: ['nurse'], providersNearby: 2, providersTotal: 5 }, context);
  assert.equal(fit.needMatched, true);
  assert.deepEqual(fit.reasons.map((r) => r.code), ['matches_need', 'available_in_governorate', 'providers_nearby']);
  assert.ok(fit.score > 60);
  assert.equal(m.scoreService({ ...wound, coverageGovernorates: ['Cairo'] }, { professionKinds: ['nurse'], providersNearby: 2 }, context).excluded, 'not_covered');
  assert.equal(m.scoreService(wound, { professionKinds: ['nurse'], providersNearby: 0, providersTotal: 4 }, context).excluded, 'no_providers_nearby');
  const unrelated = m.scoreService({ nameEn: 'Sports massage' }, { professionKinds: ['physiotherapist'], providersNearby: 1 }, context);
  assert.equal(unrelated.needMatched, false);
});

test('provider labels say only what the data supports', () => {
  const m = matching();
  const context = { governorate: 'alexandria', area: 'smouha', coordinates: [29.95, 31.2], careNeeds: ['wound_care'], needProfessions: ['nurse'], conditionWords: [] };
  const base = { serviceArea: [{ governorate: 'Alexandria', city: 'Smouha' }], profession: { code: 'nurse' }, isAvailable: true, yearsOfExperience: 8, certifications: [1] };
  const items = [
    { id: 'a', ...base, ratingAvg: 4.8, ratingCount: 12, baseLocation: { coordinates: [29.96, 31.21] } },
    { id: 'b', ...base, serviceArea: [{ governorate: 'Cairo' }], profession: { code: 'physiotherapist' }, ratingAvg: 5, ratingCount: 1, baseLocation: { coordinates: [31.2, 30.0] } },
  ].map((p) => ({ ...p, match: m.scoreProvider(p, context, { forService: true, serviceMatchesNeeds: true }) }));
  m.labelProviders(items, context);
  const [a, b] = items;
  assert.deepEqual(a.match.labels, ['best_match', 'closest', 'relevant_specialty', 'highly_rated', 'available_for_service']);
  assert.ok(!b.match.labels.includes('highly_rated')); // one 5-star review is not "highly rated"
  assert.ok(!b.match.labels.includes('near_you'));
  assert.ok(a.match.score > b.match.score);
});

test('filters are cleaned: unknown sorts fall back, numbers are clamped, ids and names are checked', () => {
  const m = matching();
  assert.deepEqual(
    m.readFilters({ sort: 'cheapest', minRating: '9', minExperience: '-2', providerTypeId: 'x', available: 'yes', q: '  Sara  ', governorate: 'الإسكندرية' }),
    { sort: 'best_match', governorate: 'alexandria', area: null, providerTypeId: null, minRating: 5, minExperience: null, available: false, q: 'Sara' },
  );
  assert.equal(m.readFilters({ q: 'x'.repeat(200) }).q.length, 80);
  assert.deepEqual(m.SORTS, ['best_match', 'nearest', 'rating', 'experience']);
});

test('ranking uses approved providers with active accounts only, then filters, sorts and labels', async () => {
  const realEligibility = require('../src/services/providerEligibility.service.js');
  const realCatalog = require('../src/models/ServiceCatalog.js');
  const CATALOG = ID(50), NURSE = ID(60);
  const provider = (n, extra) => ({ _id: ID(100 + n), userId: ID(200 + n), fullName: `Nurse ${n}`, professionId: NURSE, isApproved: true, isAvailable: true, yearsOfExperience: n, serviceArea: [{ governorate: 'Alexandria', city: 'Smouha' }], ...extra });
  const providers = [provider(1), provider(2, { isApproved: false }), provider(3), provider(4, { serviceArea: [{ governorate: 'Cairo' }] }), provider(5)];
  const accesses = providers.map((p) => ({ providerId: p._id, catalogId: CATALOG }));
  let providerFilter = null;
  const m = load('../src/services/matching.service.js', {
    '../models/PatientProfile': { findOne: () => query({ _id: PATIENT, location: { governorate: 'Alexandria', area: 'Smouha' }, healthInfo: { careNeeds: ['wound_care'] } }) },
    '../models/ServiceAccess': { find: () => query(accesses) },
    '../models/ProviderProfile': {
      find: (filter) => {
        providerFilter = filter;
        const ids = new Set(filter._id.$in.map(String));
        return query(providers.filter((p) => ids.has(String(p._id)) && p.isApproved === filter.isApproved && (!filter.fullName || filter.fullName.test(p.fullName))));
      },
    },
    '../models/Profession': { find: () => query([{ _id: NURSE, code: 'nurse', nameEn: 'Nurse' }]) },
    '../models/ServiceCatalog': { ...realCatalog, find: () => query([{ _id: CATALOG, code: 'wound', status: 'published', isActive: true, nameEn: 'Wound care', professionIds: [NURSE] }]) },
    '../models/CatalogCategory': { find: () => query([]) },
    './providerEligibility.service': { ...realEligibility, activeUserIds: async (ids) => new Set(ids.map(String).filter((id) => id !== ID(205))) }, // Nurse 5 is suspended
    './ratingSummary.service': { batchSummary: async () => new Map([[ID(103), { ratingAvg: 4.9, ratingCount: 10 }]]) },
  });
  const user = { _id: PATIENT_USER };

  const ranked = await m.rankDirectory(user, {});
  assert.equal(providerFilter.isApproved, true);
  assert.deepEqual(ranked.items.map((item) => item.fullName), ['Nurse 3', 'Nurse 1', 'Nurse 4']); // never unapproved Nurse 2, never suspended Nurse 5
  assert.equal(ranked.items[0].generallyVerified, true);
  assert.ok(ranked.items[0].match.labels.includes('best_match'));
  assert.ok(ranked.items[0].match.reasons.some((reason) => reason.code === 'covers_governorate'));

  assert.deepEqual((await m.rankDirectory(user, { governorate: 'alexandria' })).items.map((i) => i.fullName), ['Nurse 3', 'Nurse 1']);
  assert.deepEqual((await m.rankDirectory(user, { sort: 'experience' })).items.map((i) => i.fullName), ['Nurse 4', 'Nurse 3', 'Nurse 1']);
  assert.deepEqual((await m.rankDirectory(user, { minRating: '4.5' })).items.map((i) => i.fullName), ['Nurse 3']);
  const named = await m.rankDirectory(user, { q: 'nurse 4' });
  assert.ok(providerFilter.fullName instanceof RegExp);
  assert.deepEqual(named.items.map((i) => i.fullName), ['Nurse 4']);
  const paged = await m.rankDirectory(user, { limit: '1', page: '2' });
  assert.equal(paged.total, 3);
  assert.deepEqual(paged.items.map((i) => i.fullName), ['Nurse 1']);
});

test('suggestions leave out providers who stopped taking requests; browse lists keep them, marked', async () => {
  const realEligibility = require('../src/services/providerEligibility.service.js');
  const realCatalog = require('../src/models/ServiceCatalog.js');
  const CATALOG = ID(51), NURSE = ID(61);
  const nurse = (name, n, isAvailable) => ({ _id: ID(300 + n), userId: ID(400 + n), fullName: name, professionId: NURSE, isApproved: true, isAvailable, yearsOfExperience: 5, serviceArea: [{ governorate: 'Alexandria', city: 'Smouha' }] });
  const providers = [nurse('Nurse A', 1, true), nurse('Nurse B', 2, false)];
  const accesses = providers.map((p) => ({ providerId: p._id, catalogId: CATALOG }));
  const filters = [];
  const m = load('../src/services/matching.service.js', {
    '../models/PatientProfile': { findOne: () => query({ _id: PATIENT, location: { governorate: 'Alexandria', area: 'Smouha' }, healthInfo: { careNeeds: ['wound_care'] } }) },
    '../models/ServiceAccess': { find: () => query(accesses) },
    '../models/ProviderProfile': {
      find: (filter) => {
        filters.push(filter);
        const ids = new Set(filter._id.$in.map(String));
        const open = filter.isAvailable?.$ne === false;
        return query(providers.filter((p) => ids.has(String(p._id)) && p.isApproved === filter.isApproved && (!open || p.isAvailable !== false)));
      },
    },
    '../models/Profession': { find: () => query([{ _id: NURSE, code: 'nurse', nameEn: 'Nurse' }]) },
    '../models/ServiceCatalog': { ...realCatalog, find: () => query([{ _id: CATALOG, code: 'wound', status: 'published', isActive: true, nameEn: 'Wound care', professionIds: [NURSE] }]) },
    '../models/CatalogCategory': { find: () => query([]) },
    './providerEligibility.service': { ...realEligibility, activeUserIds: async (ids) => new Set(ids.map(String)) },
    './ratingSummary.service': { batchSummary: async () => new Map() },
  });
  const user = { _id: PATIENT_USER };

  const suggested = await m.recommendationsFor(user);
  assert.deepEqual(suggested.providers.map((p) => p.fullName), ['Nurse A']);
  assert.equal(suggested.services.length, 1);
  assert.equal(suggested.services[0].providersCount, 1); // Nurse B is not counted as available
  assert.ok(filters.every((filter) => filter.isAvailable?.$ne === false)); // both suggestion queries ask for open providers

  filters.length = 0;
  const browse = await m.rankDirectory(user, {});
  assert.equal(filters[0].isAvailable, undefined);
  assert.deepEqual(browse.items.map((item) => item.fullName).sort(), ['Nurse A', 'Nurse B']);
  const closed = browse.items.find((item) => item.fullName === 'Nurse B');
  assert.equal(closed.isAvailable, false);
  assert.ok(!closed.match.labels.includes('available_for_service'));
  assert.deepEqual((await m.rankDirectory(user, { available: 'true' })).items.map((item) => item.fullName), ['Nurse A']);
});

// ---------- two-way reports ----------

test('report categories depend on who is reported, and both APIs share the same policy', () => {
  const policy = require('../src/utils/feedbackPolicy.js');
  const adminPolicy = require('../../../admin/api/src/utils/feedbackPolicy.js');
  assert.deepEqual(policy.reportCategories, adminPolicy.reportCategories);
  assert.deepEqual(policy.adminOutcomes, adminPolicy.adminOutcomes);
  // what a provider can report about a patient
  for (const category of ['inappropriate_conduct', 'harassment', 'verbal_abuse', 'fraud', 'safety', 'booking_issue', 'other']) {
    assert.ok(policy.reportCategories.patient.includes(category), category);
  }
  assert.equal(policy.reportCategories.patient.includes('service_quality'), false);
  // what a patient can report about a provider
  assert.ok(policy.reportCategories.provider.includes('service_quality'));
  // every category either side can use is valid in the shared case model
  assert.deepEqual([...new Set([...policy.reportCategories.provider, ...policy.reportCategories.patient])].sort(), [...policy.categories].sort());
  for (const outcome of ['no_violation', 'warning_issued', 'account_suspended', 'account_reactivated', 'booking_reviewed', 'referred', 'other']) {
    assert.ok(policy.adminOutcomes.includes(outcome), outcome);
  }
});
