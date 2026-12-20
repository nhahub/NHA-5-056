// The demo seed (scripts/seed-demo.js): every document it would write is checked against the apps' own schemas,
// the references and unique keys, the money, the scores and the booking rules, and the app's own matching is run
// on the result. No database: the data is built in memory, and the removal is checked against a fake database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const sift = require('sift').default || require('sift');

const { buildDemoData } = require('../scripts/demo-seed/build');
const { validateAll, removeDemo, MANIFEST, MANIFEST_ID } = require('../scripts/seed-demo');
const ServiceCatalog = require('../src/models/ServiceCatalog');
const { isAvailableAt, coversGovernorate } = require('../src/services/providerEligibility.service');
const { medicalDigest } = require('../src/services/patientProfile.service');

// DEMO_TEST_SEED / DEMO_TEST_NOW try the same checks on another world or another day
const NOW = new Date(process.env.DEMO_TEST_NOW || '2026-12-09T08:00:00Z');
const SEED = Number(process.env.DEMO_TEST_SEED || 2026);
const HASH = '$2a$12$abcdefghijklmnopqrstuu8b5y3QnCw3QX5q8m1eS6yQwJYb7m1Hq';
const build = (options = {}) => buildDemoData({ now: NOW, seed: SEED, passwordHash: HASH, imageBase: 'http://localhost:3000', isLive: ServiceCatalog.isLiveOf, ...options });
const { docs, accounts } = build();
const S = (value) => String(value);
const byId = (list) => new Map(list.map((doc) => [S(doc._id), doc]));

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

// A read-only model over an array: Mongo filters through sift, Mongoose-style chaining
function memory(rows, statics = {}) {
  const run = (filter = {}) => rows.filter(sift(filter));
  const chain = (value) => {
    let result = value;
    const q = {
      select() { return q; }, populate() { return q; }, sort() { return q; }, skip() { return q; },
      limit(n) { if (Array.isArray(result)) result = result.slice(0, n); return q; },
      lean: async () => result,
      then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
    };
    return q;
  };
  return { ...statics, find: (filter) => chain(run(filter)), findOne: (filter) => chain(run(filter)[0] || null), countDocuments: async (filter) => run(filter).length };
}

test('the demo is large and covers every state the screens show', () => {
  assert.equal(accounts.patients.length, 32);
  assert.equal(accounts.providers.length, 26);
  const statuses = new Set(docs.bookings.map((b) => b.status));
  const daytime = (({ hour }) => hour >= 9 && hour <= 21)(require('../src/utils/cairoTime').cairoParts(NOW));
  const expected = ['completed', 'cancelled', 'confirmed', 'pending_payment', ...(daytime ? ['in_progress', 'arrived', 'provider_on_the_way'] : [])];
  for (const status of expected) assert.ok(statuses.has(status), status);
  if (!daytime) assert.ok(!statuses.has('in_progress'), 'no visit in progress at night');
  const requests = new Set(docs.requests.map((r) => `${r.type}:${r.status}`));
  for (const kind of ['public:open', 'direct:open', 'public:assigned', 'direct:assigned', 'direct:declined', 'public:expired', 'public:cancelled']) assert.ok(requests.has(kind), kind);
  assert.ok(new Set(docs.applications.map((a) => a.status)).size >= 3); // approved, submitted, under_review
  assert.ok(docs.accesses.some((a) => a.status !== 'approved')); // service applications waiting for the admin
  assert.ok(docs.topups.some((t) => t.status === 'pending') && docs.topups.some((t) => t.status === 'recorded'));
  assert.ok(docs.ratings.some((r) => r.visibility === 'hidden'));
  assert.deepEqual(new Set(docs.reports.map((r) => r.reporterRole)), new Set(['patient', 'provider']));
  assert.ok(docs.users.some((u) => !u.isActive && u.role === 'patient') && docs.users.some((u) => !u.isActive && u.role === 'provider'));
  assert.ok(docs.bookings.length > 100 && docs.messages.length > 80 && docs.notifications.length > 150);
});

test('every document passes the Client API schemas', async () => {
  assert.deepEqual(await validateAll(docs), []);
});

test('reference data the admin owns also passes the Admin API schemas', async () => {
  const admin = (name) => require(path.join(__dirname, '../../../admin/api/src/models', name));
  const checks = [
    ['categories', admin('serviceCategoryModel')],
    ['services', admin('serviceCatalogModel')],
    ['professions', admin('professionModel')],
    ['ratings', admin('ratingModel')],
    ['reports', admin('userReportModel')],
    ['topups', admin('bankTopupModel')],
  ];
  const problems = [];
  for (const [key, Model] of checks) {
    for (const doc of docs[key]) {
      try { await new Model(doc).validate(); } catch (error) { problems.push(`${key}: ${error.message}`); }
    }
  }
  assert.deepEqual(problems, []);
});

test('references resolve and unique keys hold', () => {
  const users = byId(docs.users), patients = byId(docs.patientProfiles), providers = byId(docs.providerProfiles);
  const services = byId(docs.services), requests = byId(docs.requests), offers = byId(docs.offers), bookings = byId(docs.bookings);
  const conversations = byId(docs.conversations);
  const unique = (list, key, label) => assert.equal(new Set(list.map(key)).size, list.length, label);
  unique(docs.users, (u) => u.email, 'user email');
  unique(docs.users, (u) => u.phone, 'user phone');
  unique(docs.offers, (o) => `${o.requestId}:${o.providerId}`, 'offer per provider per request');
  unique(docs.offers.filter((o) => o.status === 'accepted'), (o) => S(o.requestId), 'one accepted offer per request');
  unique(docs.bookings, (b) => S(b.requestId), 'one booking per request');
  unique(docs.ratings, (r) => S(r.bookingId), 'one rating per booking');
  unique(docs.follows, (f) => `${f.patientId}:${f.providerId}`, 'follow');
  unique(docs.accesses, (a) => `${a.providerId}:${a.catalogId}`, 'service access');
  unique(docs.ledger, (l) => l.idempotencyKey, 'ledger key');
  unique(docs.topups, (t) => t.transferReference, 'transfer reference');
  unique(docs.conversations, (c) => S(c.bookingId), 'conversation per booking');
  for (const p of docs.patientProfiles) assert.equal(users.get(S(p.userId))?.role, 'patient');
  for (const p of docs.providerProfiles) assert.equal(users.get(S(p.userId))?.role, 'provider');
  for (const b of docs.bookings) {
    assert.ok(patients.has(S(b.patientId)) && providers.has(S(b.providerId)), 'booking parties');
    assert.equal(S(patients.get(S(b.patientId)).userId), S(b.patientUserId));
    assert.equal(S(providers.get(S(b.providerId)).userId), S(b.providerUserId));
    assert.ok(services.has(S(b.catalogId)), 'booking service');
    const request = requests.get(S(b.requestId));
    const offer = offers.get(S(b.offerId));
    assert.equal(S(request.assignedBookingId), S(b._id));
    assert.equal(S(request.assignedOfferId), S(b.offerId));
    assert.equal(offer.status, 'accepted');
    assert.equal(S(offer.providerId), S(b.providerId));
    assert.equal(+offer.availableAt, +b.scheduledAt);
  }
  for (const r of docs.requests) assert.equal(r.offersCount, docs.offers.filter((o) => S(o.requestId) === S(r._id)).length, 'offersCount');
  for (const m of docs.messages) assert.ok(conversations.has(S(m.conversationId)));
  for (const c of docs.conversations) assert.ok(bookings.has(S(c.bookingId)));
  for (const f of docs.follows) assert.ok(users.has(S(f.patientId)) && providers.has(S(f.providerId)));
  for (const n of docs.notifications) assert.ok(users.has(S(n.userId)));
  for (const r of docs.reports) assert.ok(bookings.has(S(r.bookingId)) && users.has(S(r.reporterUserId)) && users.has(S(r.reportedUserId)));
});

test('money adds up: ledger, balances and commissions', () => {
  const providers = byId(docs.providerProfiles);
  for (const balance of docs.balances) {
    const entries = docs.ledger.filter((l) => S(l.providerId) === S(balance.providerId)).sort((a, b) => a.createdAt - b.createdAt);
    let running = 0;
    for (const entry of entries) {
      running += entry.amount;
      assert.equal(entry.balanceAfter, running, 'balanceAfter follows the entries');
      assert.ok(Number.isInteger(entry.amount) && entry.amount !== 0);
    }
    assert.equal(Math.round(balance.balance * 100), running, 'ProviderBalance (EGP) = ledger (piastres)');
    assert.equal(providers.get(S(balance.providerId)).balance, running, 'providerprofiles.balance is piastres');
    assert.equal(balance.isPaused, balance.balance <= 0);
  }
  for (const booking of docs.bookings.filter((b) => b.status === 'completed')) {
    const entry = docs.ledger.find((l) => S(l.referenceId) === S(booking._id));
    assert.ok(entry, 'every completed visit took its commission');
    assert.equal(entry.amount, -Math.round(booking.commissionAmountSnapshot * 100));
    assert.equal(booking.paymentStatus, 'paid_cash');
  }
  for (const topup of docs.topups.filter((t) => t.status === 'recorded')) {
    assert.ok(docs.ledger.some((l) => S(l.referenceId) === S(topup._id) && l.amount === topup.amount));
  }
});

test('ratings and provider scores agree', () => {
  const bookings = byId(docs.bookings);
  for (const rating of docs.ratings) {
    const booking = bookings.get(S(rating.bookingId));
    assert.equal(booking.status, 'completed');
    assert.equal(S(booking.ratingId), S(rating._id));
    assert.equal(S(booking.patientUserId), S(rating.patientUserId));
    assert.equal(S(booking.providerId), S(rating.providerProfileId));
    assert.ok(rating.createdAt >= booking.completedAt && rating.createdAt <= NOW);
  }
  for (const provider of docs.providerProfiles) {
    const stars = docs.ratings.filter((r) => S(r.providerProfileId) === S(provider._id) && r.visibility === 'published').map((r) => r.stars);
    assert.equal(provider.ratingCount, stars.length);
    assert.equal(provider.ratingAvg, stars.length ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : 0);
  }
});

test('bookings follow the marketplace rules', () => {
  const providers = byId(docs.providerProfiles), services = byId(docs.services), users = byId(docs.users);
  const active = ['pending_payment', 'confirmed', 'provider_on_the_way', 'arrived', 'in_progress'];
  for (const booking of docs.bookings) {
    const provider = providers.get(S(booking.providerId));
    assert.ok(provider.isApproved, 'only approved providers have visits');
    assert.ok(docs.accesses.some((a) => S(a.providerId) === S(provider._id) && S(a.catalogId) === S(booking.catalogId) && a.status === 'approved'), 'approved for that service');
    assert.ok(coversGovernorate(provider, booking.address.governorate), 'covers the address');
    const history = booking.statusHistory;
    if (history.length) assert.equal(history[history.length - 1].to, booking.status, 'history ends at the status');
    if (booking.status === 'completed') assert.ok(booking.completedAt <= NOW && booking.scheduledAt < NOW);
    if (booking.status === 'cancelled') assert.ok(booking.cancelledAt && booking.cancellationReason && booking.cancelledBy);
    if (['confirmed', 'pending_payment'].includes(booking.status)) {
      assert.ok(booking.scheduledAt > NOW, 'coming visits are in the future');
      assert.ok(users.get(S(provider.userId)).isActive && provider.isAvailable, 'coming visits have an active provider');
      assert.ok(isAvailableAt(provider, booking.scheduledAt), 'inside the provider hours');
      assert.ok(ServiceCatalog.isLiveOf(services.get(S(booking.catalogId))));
    }
    if (booking.status === 'pending_payment') {
      // exactly what the payment simulator checks before it confirms
      assert.equal(booking.paymentMethod, 'visa_simulation');
      assert.equal(booking.currencySnapshot, 'EGP');
      assert.equal(booking.statusHistory.length, 0, 'not confirmed yet');
    }
  }
  // a provider never has two active visits at the same time
  for (const provider of docs.providerProfiles) {
    const visits = docs.bookings.filter((b) => S(b.providerId) === S(provider._id) && active.includes(b.status)).sort((a, b) => a.scheduledAt - b.scheduledAt);
    for (let i = 1; i < visits.length; i += 1) {
      assert.ok(visits[i].scheduledAt >= new Date(+visits[i - 1].scheduledAt + visits[i - 1].durationMinutes * 60000), 'no overlap');
    }
  }
  // open requests can still be answered, and their offers come from providers who may answer
  for (const request of docs.requests.filter((r) => r.status === 'open')) {
    assert.ok(request.expiresAt > NOW && request.preferredTime.from > NOW);
    for (const offer of docs.offers.filter((o) => S(o.requestId) === S(request._id))) {
      assert.equal(offer.status, 'sent');
      const provider = providers.get(S(offer.providerId));
      assert.ok(provider.isApproved && provider.isAvailable && coversGovernorate(provider, request.address.governorate));
      assert.ok(offer.price >= request.minPriceSnapshot);
    }
  }
});

test('medical reviews match the content they vouch for, and nothing is in the future', () => {
  const reviewed = docs.patientProfiles.filter((p) => p.healthInfo?.review);
  assert.ok(reviewed.length > 0);
  for (const profile of reviewed) assert.equal(profile.healthInfo.review.digest, medicalDigest(profile.healthInfo));
  for (const [key, list] of Object.entries(docs)) {
    for (const doc of list) {
      assert.ok(doc.createdAt <= NOW, `${key} createdAt`);
      assert.ok(doc.updatedAt <= NOW && doc.updatedAt >= doc.createdAt, `${key} updatedAt`);
    }
  }
});

test('the same seed builds the same world; existing reference data is reused, not duplicated', () => {
  const again = build();
  const shape = (d) => d.bookings.map((b) => `${b.status}:${b.priceSnapshot}:${+b.scheduledAt}`).join('|');
  assert.equal(shape(again.docs), shape(docs));
  assert.notEqual(shape(build({ seed: SEED + 1 }).docs), shape(docs));
  const nurse = { _id: '6650000000000000000000a1', code: 'nurse' };
  const wound = { _id: '6650000000000000000000b1', code: 'wound-dressing', status: 'published', isActive: true, pricing: { minPrice: 180, estimatedDurationMinutes: 30 } };
  const archived = { _id: '6650000000000000000000b2', code: 'knee-rehab', status: 'archived', isActive: false };
  const reused = build({ existing: { professions: { nurse }, services: { 'wound-dressing': wound, 'knee-rehab': archived } } }).docs;
  assert.ok(!reused.professions.some((p) => p.code === 'nurse'));
  assert.ok(!reused.services.some((s) => s.code === 'wound-dressing' || s.code === 'knee-rehab'));
  assert.ok(reused.bookings.some((b) => S(b.catalogId) === wound._id), 'the existing live service is booked');
  assert.ok(!reused.bookings.some((b) => S(b.catalogId) === archived._id), 'an archived one is not');
  assert.ok(reused.providerProfiles.filter((p) => S(p.professionId) === nurse._id).length > 10);
});

test('the app matching finds suggestions in the demo data', async () => {
  const realEligibility = require('../src/services/providerEligibility.service');
  const active = new Set(docs.users.filter((u) => u.isActive).map((u) => S(u._id)));
  const summaries = new Map();
  for (const provider of docs.providerProfiles) summaries.set(S(provider._id), { ratingAvg: provider.ratingCount ? provider.ratingAvg : null, ratingCount: provider.ratingCount });
  const matching = load('../src/services/matching.service.js', {
    '../models/PatientProfile': memory(docs.patientProfiles),
    '../models/Profession': memory(docs.professions),
    '../models/CatalogCategory': memory(docs.categories),
    '../models/ServiceCatalog': memory(docs.services, { ...ServiceCatalog }),
    '../models/ServiceAccess': memory(docs.accesses),
    '../models/ProviderProfile': memory(docs.providerProfiles),
    './providerEligibility.service': { ...realEligibility, activeUserIds: async (ids) => new Set(ids.map(S).filter((id) => active.has(id))) },
    './ratingSummary.service': { batchSummary: async (ids) => new Map(ids.map((id) => [S(id), summaries.get(S(id))])) },
  });
  const patients = docs.patientProfiles.filter((p) => p.identityStatus === 'verified' && p.healthInfo);
  let suggested = 0;
  for (const patient of patients) {
    const result = await matching.recommendationsFor({ _id: patient.userId });
    if (!result.services.length || !result.providers.length) continue;
    suggested += 1;
    for (const provider of result.providers) {
      const profile = docs.providerProfiles.find((p) => S(p._id) === S(provider.id));
      assert.ok(profile.isApproved && profile.isAvailable && active.has(S(profile.userId)), 'suggests only approved, active, open providers');
    }
  }
  assert.ok(suggested >= patients.length * 0.8, `${suggested} of ${patients.length} patients get suggestions`);
});

test('removal touches only what the demo made', async () => {
  const filters = [];
  const manifest = { _id: MANIFEST_ID, ids: Object.fromEntries(Object.entries(docs).map(([k, list]) => [k, list.map((d) => d._id)])) };
  const db = {
    collection: (name) => ({
      findOne: async () => (name === MANIFEST ? manifest : null),
      distinct: async () => [],
      deleteMany: async (filter) => { filters.push([name, filter]); return { deletedCount: 0 }; },
      deleteOne: async (filter) => { filters.push([name, filter]); return { deletedCount: 1 }; },
    }),
  };
  const log = console.log;
  console.log = () => {};
  try { assert.equal(await removeDemo(db), true); } finally { console.log = log; }
  const restricted = (filter) => JSON.stringify(filter).includes('$in');
  for (const [name, filter] of filters.filter(([name]) => name !== MANIFEST)) assert.ok(restricted(filter), `${name} delete is limited to demo ids`);
  assert.ok(filters.some(([name, f]) => name === 'users' && f.email), 'users are deleted only with the demo email pattern');
  // reference data: only the ids the demo created
  const services = filters.find(([name]) => name === 'servicecatalogs')[1];
  assert.equal(services._id.$in.length, docs.services.length);
});
