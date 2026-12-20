// Builds the whole demo world as plain documents, without touching the database: reference data (professions,
// catalog categories and services), patients, providers, their verification and service approvals, balances,
// requests, offers, bookings in every state, chats, ratings, follows, notifications and two-way reports.
// The same seed number gives the same people, choices and texts; times are relative to `now`.
// seed-demo.js validates and writes what this returns; tests/seed-demo.test.cjs checks it.

const { Types } = require('mongoose');
const C = require('./content');
const { fromCairoLocal, cairoParts } = require('../../src/utils/cairoTime');
const { isAvailableAt } = require('../../src/services/providerEligibility.service');
const { medicalDigest } = require('../../src/services/patientProfile.service');

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const ACTIVE = ['pending_provider', 'pending_payment', 'confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress'];
const COMMISSION_RATE = 0.15; // the Client API's cash commission (services/booking.service.js)
const piastres = (egp) => Math.round(egp * 100);
const pad = (n, size = 2) => String(n).padStart(size, '0');

// A small deterministic random generator (mulberry32)
function generator(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (list) => list[Math.floor(next() * list.length)];
  const chance = (p) => next() < p;
  const shuffle = (list) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const weighted = (pairs) => {
    const total = pairs.reduce((sum, [, w]) => sum + w, 0);
    let roll = next() * total;
    for (const [value, w] of pairs) {
      roll -= w;
      if (roll < 0) return value;
    }
    return pairs[pairs.length - 1][0];
  };
  return { next, int, pick, chance, shuffle, weighted };
}

const placeOf = (key) => C.PLACES.find((place) => place.key === key);
const areaOf = (key, name) => placeOf(key).areas.find(([area]) => area === name);

/**
 * @param {object} options
 * @param {Date}   options.now           the moment the demo is built for
 * @param {number} options.seed          random seed (same seed, same world)
 * @param {string} options.passwordHash  bcrypt hash every demo account gets
 * @param {string} [options.imageBase]   origin of the Client Web (pictures in public/images); none: no pictures
 * @param {object} [options.existing]    documents already in the database, by code:
 *                                       { professions: {code: doc}, categories: {code: doc}, services: {code: doc} }
 * @param {object} [options.adminId]     staff _id written on admin actions (reports); a new id when absent
 * @param {Function} [options.isLive]    ServiceCatalog.isLiveOf, to reuse only live existing services
 */
function buildDemoData({ now = new Date(), seed = 2026, passwordHash, imageBase = null, existing = {}, adminId = null, isLive = () => true } = {}) {
  if (!passwordHash) throw new Error('passwordHash is required');
  const r = generator(seed);
  const id = () => new Types.ObjectId();
  const ago = (ms) => new Date(now.getTime() - ms);
  const staffId = adminId || id();

  const out = {
    professions: [],
    categories: [],
    services: [],
    users: [],
    patientProfiles: [],
    providerProfiles: [],
    applications: [],
    accesses: [],
    balances: [],
    ledger: [],
    topups: [],
    requests: [],
    offers: [],
    bookings: [],
    ratings: [],
    conversations: [],
    messages: [],
    follows: [],
    notifications: [],
    reports: [],
  };
  const accounts = { patients: [], providers: [] };

  // Cairo calendar date `offset` days from now, at hh:mm Egypt time
  const cairoAt = (offsetDays, hour, minute = 0) => {
    const today = cairoParts(now);
    const day = new Date(Date.UTC(today.year, today.month - 1, today.day + offsetDays));
    const dateStr = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
    return fromCairoLocal(dateStr, `${pad(hour)}:${pad(minute)}`);
  };

  // ---------- reference data: professions, categories, services ----------
  const professions = {};
  for (const item of C.PROFESSIONS) {
    const found = existing.professions?.[item.code];
    if (found) {
      professions[item.code] = found;
      continue;
    }
    const doc = { _id: id(), ...item, description: null, isActive: true, status: 'active', visibleInRegistration: true };
    out.professions.push(doc);
    professions[item.code] = doc;
  }

  const categories = {};
  for (const item of C.CATEGORIES) {
    const found = existing.categories?.[item.code];
    if (found) {
      categories[item.code] = found;
      continue;
    }
    const doc = { _id: id(), ...item, isActive: true };
    out.categories.push(doc);
    categories[item.code] = doc;
  }

  // Services the demo can book: existing live ones are reused untouched; missing ones are created
  const services = {};
  const serviceMeta = {};
  for (const [index, item] of C.SERVICES.entries()) {
    const found = existing.services?.[item.code];
    const draft = item.status === 'draft';
    if (found) {
      if (!draft && isLive(found)) {
        services[item.code] = found;
        serviceMeta[item.code] = { ...item, price: found.pricing?.minPrice ?? found.priceReference?.min ?? item.price, minutes: found.pricing?.estimatedDurationMinutes ?? found.durationOptions?.[0] ?? item.minutes };
      }
      continue;
    }
    const doc = {
      _id: id(),
      code: item.code,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      categoryId: categories[item.category]._id,
      shortDescriptionAr: item.shortAr,
      shortDescriptionEn: item.shortEn,
      descriptionAr: `${item.shortAr} الزيارة بتتم في بيت المريض بمواعيد يختارها، والسعر النهائي بيتفق عليه مع مقدم الخدمة في العرض.`,
      descriptionEn: `${item.shortEn} The visit happens at the patient's home at a time they choose; the final price is agreed in the provider's offer.`,
      imageUrl: item.image && imageBase ? `${imageBase.replace(/\/$/, '')}/images/${item.image}` : undefined,
      displayOrder: index + 1,
      professionIds: [professions[item.profession]._id],
      requirementsDetail: {
        qualifications: [item.profession === 'nurse' ? 'بكالوريوس أو دبلوم تمريض' : 'بكالوريوس علاج طبيعي'],
        experienceYears: 1,
        skills: [item.nameAr],
      },
      requirements: ['خبرة لا تقل عن سنة في نفس الخدمة.', 'الالتزام بأدوات معقمة ونضيفة.'],
      assessment: { required: false },
      requiresPracticalExam: false,
      pricing: {
        minPrice: item.price,
        currency: 'EGP',
        unit: item.unit,
        estimatedDurationMinutes: item.minutes,
        deliveryType: 'home_visit',
        bookingInstructionsAr: 'جهز الروشتة أو التقارير الطبية لو موجودة.',
        bookingInstructionsEn: 'Have the prescription or medical reports ready if you have them.',
      },
      durationOptions: [item.minutes],
      priceReference: { min: item.price, max: item.price * 2 },
      coverage: { governorates: [...C.MAIN_GOVERNORATES] },
      status: draft ? 'draft' : 'published',
      isActive: true,
      isFeatured: Boolean(item.featured),
      visibility: 'public',
      createdAt: ago(r.int(200, 400) * DAY),
    };
    out.services.push(doc);
    if (!draft) {
      services[item.code] = doc;
      serviceMeta[item.code] = item;
    }
  }
  const liveCodes = Object.keys(services);
  const codesOf = (profession) => liveCodes.filter((code) => serviceMeta[code].profession === profession);

  // ---------- providers ----------
  const providers = [];
  for (const [index, item] of C.PROVIDERS.entries()) {
    const n = index + 1;
    const userId = id();
    const createdAt = ago(r.int(150, 420) * DAY);
    const approved = !item.state || item.state === 'suspended';
    const [firstKey, firstArea] = item.places[0];
    const [, lng, lat] = areaOf(firstKey, firstArea);
    const email = `demo-provider-${pad(n)}@example.com`;
    out.users.push({
      _id: userId,
      email,
      fullName: item.name,
      password: passwordHash,
      phone: `+20115500${pad(100 + n, 4)}`,
      phoneVerified: true,
      emailVerified: true,
      role: 'provider',
      isActive: item.state !== 'suspended',
      createdAt,
    });
    const schedule = C.SCHEDULES[index % C.SCHEDULES.length];
    const [degree, institution] = r.pick(C.DEGREES[item.profession]);
    const profile = {
      _id: id(),
      userId,
      professionId: professions[item.profession]._id,
      fullName: item.name,
      photoUrl: null,
      bio: r.pick(C.BIOS[item.profession]),
      yearsOfExperience: item.years,
      education: [{ degree, institution, graduationYear: now.getUTCFullYear() - item.years - 1 }],
      certifications: item.profession === 'nurse' ? [{ name: 'BLS - الإنعاش القلبي الرئوي', issuer: 'جمعية القلب الأمريكية' }] : [{ name: 'العلاج اليدوي للعمود الفقري', issuer: 'نقابة العلاج الطبيعي' }],
      serviceArea: item.places.map(([governorate, city]) => ({ governorate, city })),
      availability: schedule.map(([day, startTime, endTime]) => ({ day, startTime, endTime })),
      baseLocation: { type: 'Point', coordinates: [lng, lat] },
      isAvailable: item.open !== false,
      isApproved: approved,
      ratingAvg: 0,
      ratingCount: 0,
      balance: 0,
      createdAt,
    };
    out.providerProfiles.push(profile);
    const submittedAt = new Date(createdAt.getTime() + r.int(1, 5) * DAY);
    const decidedAt = new Date(submittedAt.getTime() + r.int(2, 9) * DAY);
    out.applications.push({
      _id: id(),
      providerId: profile._id,
      professionId: profile.professionId,
      licenseNumber: `${item.profession === 'nurse' ? 'NUR' : 'PHT'}-${20480 + n * 37}`,
      licenseExpiry: new Date(now.getTime() + r.int(200, 900) * DAY),
      status: approved ? 'approved' : item.state,
      submittedAt: approved ? submittedAt : ago(r.int(1, 4) * DAY),
      decidedAt: approved ? decidedAt : null,
      decidedByAdminId: approved ? String(staffId) : null,
      reviewedAt: approved ? decidedAt : null,
      reviewedBy: approved ? staffId : null,
      createdAt: approved ? createdAt : ago(r.int(5, 9) * DAY),
    });
    accounts.providers.push({ email, name: item.name, profession: item.profession, state: item.state || (item.open === false ? 'not taking requests' : 'approved') });
    providers.push({ item, n, profile, userId, approved, codes: [], busy: [], completed: [], since: decidedAt });
  }

  // Service approvals: every approved provider offers several services of their profession; a few wait for review
  let pendingAccesses = 0;
  for (const provider of providers) {
    const own = r.shuffle(codesOf(provider.item.profession));
    if (!provider.approved) continue;
    const count = Math.min(own.length, provider.item.profession === 'nurse' ? r.int(4, 7) : r.int(3, 5));
    provider.codes = own.slice(0, count);
    const pending = own[count];
    for (const code of provider.codes) {
      const requestedAt = new Date(provider.since.getTime() + r.int(1, 6) * DAY);
      const approvedAt = new Date(requestedAt.getTime() + r.int(1, 5) * DAY);
      out.accesses.push({
        _id: id(),
        providerId: provider.profile._id,
        providerUserId: provider.userId,
        catalogId: services[code]._id,
        status: 'approved',
        requestedAt,
        providerNote: 'عندي خبرة في الخدمة دي وجاهز أبدأ.',
        approvedAt,
        reviewedAt: approvedAt,
        reviewedBy: staffId,
        decidedAt: approvedAt,
        decidedByAdminId: String(staffId),
        history: [
          { status: 'submitted', at: requestedAt, actor: 'provider', by: provider.userId },
          { status: 'approved', at: approvedAt, actor: 'admin', by: staffId, note: 'تمت مراجعة الخبرة والمستندات.' },
        ],
        createdAt: requestedAt,
      });
    }
    if (pending && pendingAccesses < 6 && r.chance(0.45)) {
      pendingAccesses += 1;
      const requestedAt = ago(r.int(1, 6) * DAY);
      const status = r.pick(['submitted', 'under_review']);
      out.accesses.push({
        _id: id(),
        providerId: provider.profile._id,
        providerUserId: provider.userId,
        catalogId: services[pending]._id,
        status,
        requestedAt,
        providerNote: 'حابب أضيف الخدمة دي لخدماتي.',
        reviewStartedAt: status === 'under_review' ? new Date(requestedAt.getTime() + DAY) : null,
        reviewStartedBy: status === 'under_review' ? staffId : null,
        history: [{ status: 'submitted', at: requestedAt, actor: 'provider', by: provider.userId }],
        createdAt: requestedAt,
      });
    }
  }

  // ---------- patients ----------
  const patients = [];
  for (const [index, item] of C.PATIENTS.entries()) {
    const n = index + 1;
    const userId = id();
    const createdAt = ago(r.int(60, 220) * DAY);
    const [key, area] = item.place;
    const [, lng, lat] = areaOf(key, area);
    const email = `demo-patient-${pad(n)}@example.com`;
    const street = r.pick(C.STREETS);
    const building = String(r.int(2, 140));
    const floor = String(r.int(1, 12));
    const apartment = String(r.int(1, 40));
    const landmark = r.pick(C.LANDMARKS);
    const lastName = item.name.split(' ').slice(1).join(' ') || item.name;
    out.users.push({
      _id: userId,
      email,
      fullName: item.name,
      password: passwordHash,
      phone: `+20115500${pad(n, 4)}`,
      phoneVerified: true,
      emailVerified: true,
      role: 'patient',
      isActive: item.state !== 'suspended',
      createdAt,
    });
    const template = C.HEALTH[item.health];
    const healthInfo = template
      ? { ...JSON.parse(JSON.stringify(template)), shareWithProviders: n % 11 !== 0, updatedAt: new Date(createdAt.getTime() + r.int(1, 20) * DAY) }
      : undefined;
    if (healthInfo && n % 5 === 0) {
      healthInfo.review = { digest: medicalDigest(healthInfo), at: new Date(healthInfo.updatedAt.getTime() + 2 * DAY), byStaffId: staffId, byName: 'فريق المراجعة الطبية', note: 'تمت مراجعة البيانات مع المريض تليفونيًا.' };
    }
    const profile = {
      _id: id(),
      userId,
      fullName: item.name,
      dateOfBirth: item.partial ? undefined : new Date(Date.UTC(item.born, r.int(0, 11), r.int(1, 28))),
      gender: item.gender,
      photoUrl: null,
      preferredLanguage: n % 6 === 0 ? 'en' : 'ar',
      location: item.partial
        ? { governorate: placeOf(key).en }
        : {
            governorate: placeOf(key).en,
            city: area,
            area,
            street,
            building,
            floor,
            apartment,
            landmark,
            address: `${street}، عمارة ${building}، الدور ${floor}، شقة ${apartment}`,
            coordinates: { type: 'Point', coordinates: [lng + (r.next() - 0.5) / 60, lat + (r.next() - 0.5) / 60] },
          },
      emergencyContact: item.partial ? undefined : { name: `${r.pick(C.CONTACT_NAMES)} ${lastName}`, relation: r.pick(C.RELATIONS), phone: `+20126600${pad(n, 4)}` },
      healthInfo,
      identityStatus: item.state === 'none' ? 'none' : 'verified',
      createdAt,
    };
    out.patientProfiles.push(profile);
    accounts.patients.push({ email, name: item.name, state: item.state || 'verified', place: `${placeOf(key).en} / ${area}` });
    patients.push({ item, n, profile, userId, key, area, street, building, apartment, landmark, coords: profile.location.coordinates?.coordinates || null, booked: [] });
  }

  // ---------- helpers for the marketplace ----------
  const providerByProfile = new Map(providers.map((p) => [String(p.profile._id), p]));
  const covers = (provider, key) => provider.profile.serviceArea.some((entry) => entry.governorate === key);
  const offering = (code, key, { future }) =>
    providers.filter(
      (p) => p.approved && p.codes.includes(code) && covers(p, key) && (!future || (p.item.state !== 'suspended' && p.profile.isAvailable))
    );
  const overlaps = (provider, start, minutes) =>
    provider.busy.some(([from, to]) => start < to && new Date(start.getTime() + minutes * MINUTE) > from);
  // A time on that day inside the provider's weekly hours and free of their other visits
  const slotFor = (provider, offsetDays, minutes, { checkHours = true } = {}) => {
    for (const hour of r.shuffle([10, 11, 12, 13, 14, 15, 16, 17, 18, 19])) {
      const when = cairoAt(offsetDays, hour, r.pick([0, 30]));
      if (!when) continue;
      if (checkHours && !isAvailableAt({ ...provider.profile, isAvailable: true }, when)) continue;
      if (checkHours && !isAvailableAt({ ...provider.profile, isAvailable: true }, new Date(when.getTime() + Math.min(minutes, 60) * MINUTE))) continue;
      if (overlaps(provider, when, minutes)) continue;
      return when;
    }
    return null;
  };
  const addressOf = (patient) => ({
    governorate: patient.key,
    city: patient.area,
    street: patient.street || r.pick(C.STREETS),
    buildingNumber: patient.building || String(r.int(2, 90)),
    apartmentNumber: patient.apartment || String(r.int(1, 30)),
    locationNotes: patient.landmark || null,
  });
  const priceFor = (code) => serviceMeta[code].price + r.pick([0, 0, 25, 50, 50, 75, 100]);
  const notify = (userId, role, type, title, titleEn, body, bodyEn, at, referenceType, referenceId, read) =>
    out.notifications.push({ _id: id(), userId, role, type, title, titleEn, body, bodyEn, referenceType, referenceId, isRead: read, readAt: read ? new Date(Math.min(at.getTime() + r.int(1, 30) * HOUR, now.getTime())) : null, createdAt: at });

  // One agreement: a request, the chosen offer (+ offers that lost) and the booking in the given state
  const agree = ({ patient, provider, code, when, status, direct = false }) => {
    const meta = serviceMeta[code];
    const minutes = meta.minutes;
    const price = priceFor(code);
    // asked, answered, chosen and confirmed: all before the visit and before now
    const requestAt = new Date(Math.min(when.getTime() - r.int(1, 4) * DAY - r.int(1, 10) * HOUR, now.getTime() - 4 * HOUR));
    const acceptedAt = new Date(Math.max(requestAt.getTime() + 30 * MINUTE, Math.min(requestAt.getTime() + r.int(2, 20) * HOUR, now.getTime() - 2 * HOUR, when.getTime() - 2 * HOUR)));
    const request = {
      _id: id(),
      patientId: patient.profile._id,
      patientUserId: patient.userId,
      catalogId: services[code]._id,
      type: direct ? 'direct' : 'public',
      targetProviderId: direct ? provider.profile._id : null,
      description: C.REQUEST_TEXT[code],
      address: addressOf(patient),
      coordinates: patient.coords ? { type: 'Point', coordinates: patient.coords } : undefined,
      preferredTime: { from: new Date(when.getTime() - HOUR), to: new Date(when.getTime() + 2 * HOUR) },
      budget: r.chance(0.4) ? price + 50 : null,
      minPriceSnapshot: meta.price,
      currency: 'EGP',
      notes: r.pick(C.REQUEST_NOTES),
      offersCount: 1,
      status: 'assigned',
      expiresAt: new Date(requestAt.getTime() + 2 * DAY),
      providerResponse: direct ? { action: 'accepted', at: acceptedAt, reason: null } : { action: null, at: null, reason: null },
      assignedAt: acceptedAt,
      createdAt: requestAt,
    };
    const offer = {
      _id: id(),
      requestId: request._id,
      providerId: provider.profile._id,
      providerUserId: provider.userId,
      kind: 'offer',
      price,
      message: r.pick(C.OFFER_MESSAGES),
      availableAt: when,
      durationMinutes: minutes,
      status: 'accepted',
      acceptedAt,
      createdAt: new Date(requestAt.getTime() + r.int(1, Math.max(1, Math.floor((acceptedAt - requestAt) / HOUR))) * HOUR / 2),
    };
    out.requests.push(request);
    out.offers.push(offer);
    if (!direct) {
      const others = r.shuffle(offering(code, patient.key, { future: false }).filter((p) => p !== provider)).slice(0, r.int(0, 2));
      for (const other of others) {
        out.offers.push({ _id: id(), requestId: request._id, providerId: other.profile._id, providerUserId: other.userId, kind: 'offer', price: priceFor(code), message: r.pick(C.OFFER_MESSAGES), availableAt: new Date(when.getTime() + r.pick([-1, 0, 1]) * HOUR), durationMinutes: minutes, status: 'closed', closedAt: acceptedAt, createdAt: new Date(Math.min(requestAt.getTime() + r.int(1, 6) * HOUR, acceptedAt.getTime() - 10 * MINUTE)) });
        request.offersCount += 1;
      }
    }

    const cash = status !== 'pending_payment';
    const history = [];
    const step = (from, to, actor, at) => history.push({ from, to, actor, actorId: actor === 'patient' ? patient.userId : actor === 'provider' ? provider.userId : null, timestamp: at });
    const booking = {
      _id: id(),
      patientId: patient.profile._id,
      patientUserId: patient.userId,
      providerId: provider.profile._id,
      providerUserId: provider.userId,
      serviceId: null,
      catalogId: services[code]._id,
      requestId: request._id,
      offerId: offer._id,
      scheduledAt: when,
      durationMinutes: minutes,
      address: request.address,
      patientNotes: request.notes,
      priceSnapshot: price,
      currencySnapshot: 'EGP',
      price,
      source: direct ? 'direct' : 'request',
      deliveryMode: 'home_visit',
      paymentMethod: cash ? 'cash' : 'visa_simulation',
      paymentStatus: 'unpaid',
      status,
      bookingType: direct ? 'direct_request' : 'from_offer',
      statusHistory: history,
      createdAt: acceptedAt,
    };
    if (status !== 'pending_payment') {
      step('pending_provider', 'confirmed', 'provider', new Date(acceptedAt.getTime() + HOUR));
      booking.commissionRateSnapshot = COMMISSION_RATE;
      booking.commissionAmountSnapshot = Math.round(price * COMMISSION_RATE * 100) / 100;
    }
    const before = (minutesBefore) => new Date(when.getTime() - minutesBefore * MINUTE);
    if (['provider_on_the_way', 'arrived', 'in_progress', 'completed'].includes(status)) step('confirmed', 'provider_on_the_way', 'provider', before(30));
    if (['arrived', 'in_progress', 'completed'].includes(status)) step('provider_on_the_way', 'arrived', 'provider', before(2));
    if (['in_progress', 'completed'].includes(status)) step('arrived', 'in_progress', 'provider', before(-3));
    if (status === 'completed') {
      const completedAt = new Date(when.getTime() + (minutes + r.int(-5, 15)) * MINUTE);
      step('in_progress', 'completed', 'provider', completedAt);
      booking.completedAt = completedAt;
      booking.paymentStatus = 'paid_cash';
      provider.completed.push(booking);
    }
    if (status === 'cancelled') {
      const by = r.chance(0.65) ? 'patient' : 'provider';
      const cancelledAt = new Date(Math.min(when.getTime() - r.int(2, 30) * HOUR, now.getTime() - HOUR));
      booking.cancelledBy = by;
      booking.cancellationReason = r.pick(C.CANCEL_REASONS[by]);
      booking.cancelledAt = cancelledAt;
      step('confirmed', 'cancelled', by, cancelledAt);
    }
    request.assignedOfferId = offer._id;
    request.assignedBookingId = booking._id;
    out.bookings.push(booking);
    if (ACTIVE.includes(status)) provider.busy.push([when, new Date(when.getTime() + minutes * MINUTE)]);
    patient.booked.push({ booking, provider, code });
    return booking;
  };

  // A direct request the provider turned down: no booking
  const declined = ({ patient, provider, code, when }) => {
    const createdAt = new Date(when.getTime() - r.int(1, 3) * DAY);
    out.requests.push({
      _id: id(),
      patientId: patient.profile._id,
      patientUserId: patient.userId,
      catalogId: services[code]._id,
      type: 'direct',
      targetProviderId: provider.profile._id,
      description: C.REQUEST_TEXT[code],
      address: addressOf(patient),
      preferredTime: { from: when, to: null },
      budget: null,
      minPriceSnapshot: serviceMeta[code].price,
      currency: 'EGP',
      notes: null,
      offersCount: 0,
      status: 'declined',
      expiresAt: new Date(createdAt.getTime() + DAY),
      providerResponse: { action: 'declined', at: new Date(createdAt.getTime() + 3 * HOUR), reason: 'مش هقدر أكون موجود في المعاد ده، آسف.' },
      createdAt,
    });
  };

  // ---------- bookings: history, today and the coming days ----------
  const live = ['in_progress', 'arrived', 'provider_on_the_way'];
  for (const patient of patients) {
    const picks = C.SERVICE_PICKS[patient.item.health] || C.SERVICE_PICKS.empty;
    const suspended = patient.item.state === 'suspended';
    // patients who never verified their identity cannot book yet
    const pastCount = patient.item.state === 'none' ? 0 : r.int(3, 7);
    const weightedPicks = picks.filter((c) => services[c]).map((c, k) => [c, picks.length - k]);
    for (let i = 0; i < pastCount && weightedPicks.length; i += 1) {
      const code = r.weighted(weightedPicks);
      const candidates = offering(code, patient.key, { future: false });
      if (!candidates.length) continue;
      // patients tend to book the same provider again
      const previous = patient.booked.filter((b) => b.code === code).map((b) => b.provider);
      const provider = previous.length && r.chance(0.6) ? r.pick(previous) : r.pick(candidates);
      const offset = -r.int(2, 170);
      if (provider.since && cairoAt(offset, 12) < provider.since) continue;
      const when = slotFor(provider, offset, serviceMeta[code].minutes);
      if (!when) continue;
      const status = r.weighted([['completed', 80], ['cancelled', 15], ['declined', 5]]);
      if (status === 'declined') declined({ patient, provider, code, when });
      else agree({ patient, provider, code, when, status, direct: r.chance(0.2) });
    }
    if (suspended || patient.item.state === 'none') continue;

    const upcoming = r.weighted([[0, 15], [1, 60], [2, 25]]);
    const codes = picks.filter((c) => services[c] && offering(c, patient.key, { future: true }).length);
    for (let i = 0; i < upcoming && codes.length; i += 1) {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const code = r.pick(codes);
        const provider = r.pick(offering(code, patient.key, { future: true }));
        const when = slotFor(provider, r.int(1, 14), serviceMeta[code].minutes);
        if (!when) continue;
        agree({ patient, provider, code, when, status: r.weighted([['confirmed', 70], ['pending_payment', 30]]), direct: r.chance(0.25) });
        break;
      }
    }
  }

  // ---------- today: one visit on the way, one just arrived, one in progress ----------
  // (only in the daytime in Egypt: nobody gets a home visit at 3 a.m.)
  const todayPatients = r.shuffle(patients.filter((p) => !p.item.state));
  const cairoHour = cairoParts(now).hour;
  for (const status of cairoHour >= 9 && cairoHour <= 21 ? live : []) {
    const startsIn = { in_progress: -25, arrived: -2, provider_on_the_way: 20 }[status];
    const when = new Date(Math.round((now.getTime() + startsIn * MINUTE) / (5 * MINUTE)) * 5 * MINUTE);
    let placed = false;
    for (const patient of todayPatients) {
      if (placed) break;
      if (patient.today) continue;
      const picks = C.SERVICE_PICKS[patient.item.health] || C.SERVICE_PICKS.empty;
      for (const code of picks.filter((c) => services[c])) {
        const provider = offering(code, patient.key, { future: true }).find((p) => !overlaps(p, when, serviceMeta[code].minutes));
        if (!provider) continue;
        agree({ patient, provider, code, when, status });
        patient.today = true;
        placed = true;
        break;
      }
    }
  }

  // ---------- open requests (the marketplace) ----------
  const openPatients = r.shuffle(patients.filter((p) => !p.item.state)).slice(0, 16);
  for (const [index, patient] of openPatients.entries()) {
    const picks = C.SERVICE_PICKS[patient.item.health] || C.SERVICE_PICKS.empty;
    const code = r.pick(picks.filter((c) => services[c]));
    if (!code) continue;
    const direct = index < 4;
    const candidates = offering(code, patient.key, { future: true });
    const target = direct ? r.pick(candidates) : null;
    if (direct && !target) continue;
    const createdAt = ago(r.int(1, 30) * HOUR);
    const day = r.int(1, 6);
    const from = cairoAt(day, r.int(10, 17));
    const request = {
      _id: id(),
      patientId: patient.profile._id,
      patientUserId: patient.userId,
      catalogId: services[code]._id,
      type: direct ? 'direct' : 'public',
      targetProviderId: direct ? target.profile._id : null,
      description: C.REQUEST_TEXT[code],
      address: addressOf(patient),
      coordinates: patient.coords ? { type: 'Point', coordinates: patient.coords } : undefined,
      preferredTime: { from, to: new Date(from.getTime() + 3 * HOUR) },
      budget: r.chance(0.5) ? serviceMeta[code].price + r.pick([50, 100, 150]) : null,
      minPriceSnapshot: serviceMeta[code].price,
      currency: 'EGP',
      notes: r.pick(C.REQUEST_NOTES),
      offersCount: 0,
      status: 'open',
      expiresAt: new Date(Math.min(from.getTime(), now.getTime() + r.int(36, 96) * HOUR)),
      providerResponse: { action: null, at: null, reason: null },
      createdAt,
    };
    out.requests.push(request);
    if (direct) {
      notify(target.userId, 'provider', 'direct_request_received', 'طلب مباشر جديد', 'New direct request', `${patient.item.name} طلب ${serviceMeta[code].nameAr} منك.`, `${patient.item.name} asked you for ${serviceMeta[code].nameEn}.`, createdAt, 'request', request._id, false);
      continue;
    }
    const bidders = r.shuffle(candidates).slice(0, r.int(0, 3));
    for (const bidder of bidders) {
      const when = slotFor(bidder, day, serviceMeta[code].minutes);
      if (!when) continue;
      const offerAt = new Date(Math.min(createdAt.getTime() + r.int(1, 8) * HOUR, now.getTime() - 10 * MINUTE));
      const offer = { _id: id(), requestId: request._id, providerId: bidder.profile._id, providerUserId: bidder.userId, kind: 'offer', price: priceFor(code), message: r.pick(C.OFFER_MESSAGES), availableAt: when, durationMinutes: serviceMeta[code].minutes, status: 'sent', createdAt: offerAt };
      out.offers.push(offer);
      request.offersCount += 1;
      notify(patient.userId, 'patient', 'offer_received', 'وصلك عرض جديد', 'New offer received', `${bidder.item.name} بعت عرض على طلب ${serviceMeta[code].nameAr}.`, `${bidder.item.name} sent an offer for ${serviceMeta[code].nameEn}.`, offerAt, 'offer', offer._id, false);
    }
    for (const provider of candidates.filter((p) => !bidders.includes(p)).slice(0, 3)) {
      notify(provider.userId, 'provider', 'request_new_match', 'طلب جديد في منطقتك', 'New request near you', `في طلب ${serviceMeta[code].nameAr} في ${patient.area}.`, `A ${serviceMeta[code].nameEn} request in ${patient.area}.`, createdAt, 'request', request._id, false);
    }
  }

  // Older requests that ended without a booking
  for (const patient of r.shuffle(patients.filter((p) => !p.item.state)).slice(0, 6)) {
    const code = r.pick((C.SERVICE_PICKS[patient.item.health] || C.SERVICE_PICKS.empty).filter((c) => services[c]));
    if (!code) continue;
    const createdAt = ago(r.int(10, 90) * DAY);
    const cancelled = r.chance(0.5);
    out.requests.push({
      _id: id(),
      patientId: patient.profile._id,
      patientUserId: patient.userId,
      catalogId: services[code]._id,
      type: 'public',
      targetProviderId: null,
      description: C.REQUEST_TEXT[code],
      address: addressOf(patient),
      preferredTime: { from: new Date(createdAt.getTime() + 2 * DAY), to: null },
      budget: null,
      minPriceSnapshot: serviceMeta[code].price,
      currency: 'EGP',
      notes: null,
      offersCount: 0,
      status: cancelled ? 'cancelled' : 'expired',
      expiresAt: new Date(createdAt.getTime() + 2 * DAY),
      cancellationReason: cancelled ? 'لقيت حد من معارفي.' : null,
      providerResponse: { action: null, at: null, reason: null },
      createdAt,
    });
  }

  // ---------- ratings, provider scores ----------
  const ratingsByProvider = new Map();
  let hidden = 0;
  for (const booking of out.bookings.filter((b) => b.status === 'completed')) {
    if (!r.chance(0.8)) continue;
    const stars = r.weighted([[5, 60], [4, 27], [3, 8], [2, 3], [1, 2]]);
    const createdAt = new Date(Math.min(booking.completedAt.getTime() + r.int(1, 48) * HOUR, now.getTime() - MINUTE));
    const hide = stars <= 2 && hidden < 2;
    if (hide) hidden += 1;
    const rating = {
      _id: id(),
      bookingId: booking._id,
      patientUserId: booking.patientUserId,
      providerProfileId: booking.providerId,
      stars,
      comment: r.pick(C.REVIEWS[stars]),
      visibility: hide ? 'hidden' : 'published',
      publishedAt: createdAt,
      moderatedAt: hide ? new Date(createdAt.getTime() + DAY) : undefined,
      moderationReason: hide ? 'التعليق محتاج مراجعة مع المريض قبل النشر.' : undefined,
      moderationHistory: hide ? [{ actorId: staffId, previous: 'published', next: 'hidden', reason: 'التعليق محتاج مراجعة مع المريض قبل النشر.', at: new Date(createdAt.getTime() + DAY) }] : undefined,
      createdAt,
    };
    out.ratings.push(rating);
    booking.ratingId = rating._id;
    if (!hide) {
      const key = String(booking.providerId);
      ratingsByProvider.set(key, [...(ratingsByProvider.get(key) || []), stars]);
      const provider = providerByProfile.get(key);
      notify(provider.userId, 'provider', 'review_published', 'تقييم جديد', 'New review', `حصلت على تقييم ${stars} من 5.`, `You received a ${stars}-star review.`, createdAt, 'review', rating._id, createdAt < ago(3 * DAY));
    }
  }
  for (const provider of providers) {
    const stars = ratingsByProvider.get(String(provider.profile._id)) || [];
    provider.profile.ratingCount = stars.length;
    provider.profile.ratingAvg = stars.length ? Math.round((stars.reduce((a, b) => a + b, 0) / stars.length) * 10) / 10 : 0;
  }

  // ---------- balances, ledger and top-ups ----------
  let topupNumber = 0;
  for (const provider of providers.filter((p) => p.approved)) {
    const entries = [];
    const welcomeAt = new Date(provider.since.getTime() + HOUR);
    entries.push({ type: 'welcome_credit', amount: 500, at: welcomeAt, key: `demo-welcome:${provider.profile._id}`, reason: 'رصيد ترحيبي' });
    const commissions = provider.completed.map((b) => ({ type: 'commission', amount: -b.commissionAmountSnapshot, at: b.completedAt, booking: b }));
    if (commissions.length >= 4) {
      const at = new Date((welcomeAt.getTime() + now.getTime()) / 2);
      topupNumber += 1;
      const topup = { _id: id(), providerId: provider.profile._id, providerUserId: provider.userId, transferReference: `DEMO-TRX-${pad(topupNumber, 4)}`, amount: piastres(1000), status: 'recorded', adminNote: 'تم التأكد من التحويل البنكي.', decidedAt: at, decidedByAdminId: String(staffId), recordedBy: staffId, recordedAt: at, createdAt: new Date(at.getTime() - 6 * HOUR) };
      out.topups.push(topup);
      entries.push({ type: 'top_up', amount: 1000, at, key: `topup:${topup._id}`, reason: 'شحن رصيد بتحويل بنكي', topup });
    }
    entries.push(...commissions);
    entries.sort((a, b) => a.at - b.at);
    let balance = 0;
    for (const entry of entries) {
      balance = Math.round((balance + entry.amount) * 100) / 100;
      out.ledger.push({
        _id: id(),
        providerId: provider.profile._id,
        type: entry.type,
        amount: piastres(entry.amount),
        balanceAfter: piastres(balance),
        reference: entry.booking ? String(entry.booking._id) : entry.topup ? entry.topup.transferReference : null,
        idempotencyKey: entry.booking ? `commission:${entry.booking._id}` : entry.key,
        reason: entry.reason || null,
        createdBy: entry.type === 'top_up' ? staffId : null,
        meta: entry.booking ? { bookingPrice: entry.booking.priceSnapshot, rate: COMMISSION_RATE } : null,
        referenceType: entry.booking ? 'booking' : entry.topup ? 'topup_notice' : null,
        referenceId: entry.booking ? entry.booking._id : entry.topup ? entry.topup._id : null,
        note: entry.booking ? `Commission deducted for booking #${entry.booking._id}` : null,
        createdAt: entry.at,
      });
    }
    provider.profile.balance = piastres(balance);
    out.balances.push({ _id: id(), providerId: provider.profile._id, providerUserId: provider.userId, balance, currency: 'EGP', commissionRate: COMMISSION_RATE, isPaused: balance <= 0, lastUpdatedAt: entries[entries.length - 1].at, createdAt: welcomeAt });
  }
  // Transfers waiting for the admin, and one refused
  for (const [index, provider] of r.shuffle(providers.filter((p) => p.approved && p.item.state !== 'suspended')).slice(0, 5).entries()) {
    topupNumber += 1;
    const createdAt = ago(r.int(2, 60) * HOUR);
    const refused = index === 4;
    out.topups.push({ _id: id(), providerId: provider.profile._id, providerUserId: provider.userId, transferReference: `DEMO-TRX-${pad(topupNumber, 4)}`, amount: piastres(r.pick([300, 500, 750, 1000])), status: refused ? 'rejected' : 'pending', rejectionReason: refused ? 'رقم التحويل مش ظاهر في كشف الحساب.' : null, decidedAt: refused ? new Date(createdAt.getTime() + 3 * HOUR) : null, decidedByAdminId: refused ? String(staffId) : null, createdAt });
  }

  // ---------- chats ----------
  const chatty = out.bookings.filter((b) => ['confirmed', 'provider_on_the_way', 'arrived', 'in_progress'].includes(b.status) || (b.status === 'completed' && b.scheduledAt > ago(45 * DAY)));
  for (const booking of chatty) {
    if (booking.status === 'completed' && !r.chance(0.6)) continue;
    const script = r.pick(C.CHATS);
    const conversation = { _id: id(), bookingId: booking._id, patientUserId: booking.patientUserId, providerUserId: booking.providerUserId, patientId: booking.patientId, providerId: booking.providerId, catalogId: booking.catalogId, revision: script.length, unread: { patient: 0, provider: 0 }, createdAt: new Date(booking.createdAt.getTime() + HOUR) };
    const start = conversation.createdAt.getTime() + 5 * MINUTE;
    const end = Math.min(booking.status === 'completed' ? booking.completedAt.getTime() + 2 * HOUR : now.getTime() - 5 * MINUTE, now.getTime() - 5 * MINUTE);
    const gap = Math.max(MINUTE, Math.floor((end - start) / (script.length + 1)));
    const fresh = booking.status !== 'completed';
    script.forEach(([role, body], index) => {
      const at = new Date(start + gap * (index + 1));
      const last = index === script.length - 1;
      const unread = fresh && last && r.chance(0.5);
      const message = { _id: id(), conversationId: conversation._id, senderUserId: role === 'patient' ? booking.patientUserId : booking.providerUserId, senderRole: role, body, sequence: index + 1, deliveredAt: at, readAt: unread ? null : new Date(Math.min(at.getTime() + r.int(1, 40) * MINUTE, now.getTime())), createdAt: at };
      out.messages.push(message);
      if (unread) conversation.unread[role === 'patient' ? 'provider' : 'patient'] += 1;
      conversation.lastMessage = { body, senderRole: role, at };
      conversation.lastMessageAt = at;
    });
    out.conversations.push(conversation);
    const lastMessage = out.messages[out.messages.length - 1];
    if (fresh && !lastMessage.readAt) {
      const toPatient = lastMessage.senderRole === 'provider';
      notify(toPatient ? booking.patientUserId : booking.providerUserId, toPatient ? 'patient' : 'provider', 'chat_message', 'رسالة جديدة', 'New message', lastMessage.body.slice(0, 80), 'You have a new message.', lastMessage.createdAt, 'booking', booking._id, false);
    }
  }

  // ---------- booking notifications ----------
  for (const booking of out.bookings) {
    const provider = providerByProfile.get(String(booking.providerId));
    const meta = Object.values(serviceMeta).find((m) => String(services[m.code]._id) === String(booking.catalogId));
    if (booking.status === 'pending_payment') {
      notify(booking.patientUserId, 'patient', 'counter_offer_accepted', 'اتعمل الحجز', 'Booking created', 'في انتظار الدفع التجريبي.', 'Awaiting simulated payment.', booking.createdAt, 'booking', booking._id, false);
      notify(booking.providerUserId, 'provider', 'offer_accepted', 'تم اختيار العرض', 'Offer selected', `المريض اختار عرضك على ${meta.nameAr}.`, `The patient selected your offer for ${meta.nameEn}.`, booking.createdAt, 'booking', booking._id, false);
    } else if (['confirmed', 'provider_on_the_way', 'arrived', 'in_progress'].includes(booking.status)) {
      const at = booking.statusHistory[0].timestamp;
      notify(booking.patientUserId, 'patient', 'booking_confirmed', 'تم تأكيد الحجز', 'Booking confirmed', `${provider.item.name} أكد زيارة ${meta.nameAr}.`, `${provider.item.name} confirmed your ${meta.nameEn} visit.`, at, 'booking', booking._id, at < ago(DAY));
      notify(booking.providerUserId, 'provider', 'offer_accepted', 'تم اختيار العرض', 'Offer selected', `المريض اختار عرضك على ${meta.nameAr}.`, `The patient selected your offer for ${meta.nameEn}.`, booking.createdAt, 'booking', booking._id, true);
    } else if (booking.status === 'completed' && booking.completedAt > ago(20 * DAY)) {
      notify(booking.patientUserId, 'patient', 'booking_completed', 'الزيارة خلصت', 'Visit completed', `قيّم زيارة ${provider.item.name} عشان تساعد غيرك.`, `Rate your visit with ${provider.item.name} to help others.`, booking.completedAt, 'booking', booking._id, Boolean(booking.ratingId));
    } else if (booking.status === 'cancelled' && booking.cancelledAt > ago(30 * DAY)) {
      const toPatient = booking.cancelledBy === 'provider';
      notify(toPatient ? booking.patientUserId : booking.providerUserId, toPatient ? 'patient' : 'provider', 'booking_cancelled', 'اتلغى الحجز', 'Booking cancelled', booking.cancellationReason, 'The booking was cancelled.', booking.cancelledAt, 'booking', booking._id, true);
    }
  }

  // ---------- follows ----------
  const followed = new Set();
  for (const patient of patients) {
    const mine = [...new Set(patient.booked.filter((b) => b.booking.status === 'completed').map((b) => b.provider))];
    for (const provider of r.shuffle(mine).slice(0, r.int(0, 3))) {
      const key = `${patient.userId}:${provider.profile._id}`;
      if (followed.has(key)) continue;
      followed.add(key);
      out.follows.push({ _id: id(), patientId: patient.userId, providerId: provider.profile._id, createdAt: ago(r.int(1, 60) * DAY) });
    }
  }

  // ---------- reports (both directions) ----------
  const reportable = r.shuffle(out.bookings.filter((b) => ['completed', 'cancelled'].includes(b.status) && b.scheduledAt > ago(80 * DAY)));
  const patientById = new Map(patients.map((p) => [String(p.profile._id), p]));
  const status = (c, next, at, text) => {
    c.events.push({ _id: id(), type: 'status', actorId: staffId, actorRole: 'admin', audience: 'reporter', text, previous: c.status, next, createdAt: at });
    c.status = next;
  };
  for (const [index, spec] of C.REPORTS.entries()) {
    const booking = reportable[index];
    if (!booking) break;
    const patient = patientById.get(String(booking.patientId));
    const provider = providerByProfile.get(String(booking.providerId));
    const byPatient = spec.by === 'patient';
    const createdAt = new Date(Math.min(booking.scheduledAt.getTime() + r.int(3, 48) * HOUR, now.getTime() - 6 * HOUR));
    const reporterUserId = byPatient ? patient.userId : provider.userId;
    const c = {
      _id: id(),
      bookingId: booking._id,
      reporterUserId,
      reporterRole: spec.by,
      reportedUserId: byPatient ? provider.userId : patient.userId,
      reportedRole: byPatient ? 'provider' : 'patient',
      reporterName: byPatient ? patient.item.name : provider.item.name,
      reportedName: byPatient ? provider.item.name : patient.item.name,
      category: spec.category,
      description: spec.text,
      status: 'submitted',
      reportedInvited: false,
      events: [{ _id: id(), type: 'submitted', actorId: reporterUserId, actorRole: spec.by, audience: 'reporter', createdAt }],
      createdAt,
    };
    const t = (hours) => new Date(Math.min(createdAt.getTime() + hours * HOUR, now.getTime() - MINUTE));
    if (spec.status !== 'submitted') status(c, 'under_review', t(5), 'استلمنا الشكوى وبنراجعها.');
    if (spec.status === 'waiting_for_user') {
      c.events.push({ _id: id(), type: 'request_information', actorId: staffId, actorRole: 'admin', audience: 'reporter', text: 'ممكن توضح حصل إمتى بالظبط ومين كان موجود؟', previous: 'under_review', next: 'waiting_for_user', createdAt: t(9) });
      c.status = 'waiting_for_user';
      c.awaitingUserId = reporterUserId;
    }
    if (['resolved', 'closed'].includes(spec.status)) {
      c.events.push({ _id: id(), type: 'admin_action', actorId: staffId, actorRole: 'admin', audience: 'internal', text: 'تواصلنا مع الطرفين وراجعنا تفاصيل الحجز.', outcome: spec.outcome, previous: 'under_review', next: 'under_review', createdAt: t(20) });
      status(c, 'resolved', t(26), 'راجعنا الشكوى واتخذنا الإجراء المناسب. شكرًا إنك بلغتنا.');
      c.resolution = { outcome: spec.outcome, summary: 'تمت مراجعة الحالة مع الطرفين.', at: t(26), byStaffId: staffId };
    }
    if (spec.status === 'rejected') {
      status(c, 'rejected', t(20), 'البيانات المتاحة مش كفاية نثبت المشكلة.');
      c.resolution = { outcome: 'no_violation', summary: 'مفيش دليل كافي.', at: t(20), byStaffId: staffId };
    }
    if (spec.status === 'closed') status(c, 'closed', t(40), 'اتقفلت الشكوى.');
    out.reports.push(c);
    notify(reporterUserId, spec.by, 'report_submitted', 'تم تقديم الشكوى', 'Report submitted', 'يمكنك متابعة حالة الشكوى من صفحة الشكاوى.', 'You can follow the report from your reports page.', createdAt, 'report', c._id, true);
  }

  // Welcome notifications so nobody starts with an empty list
  for (const user of out.users) {
    const patient = user.role === 'patient';
    notify(user._id, user.role, 'welcome', 'أهلًا بيك في طبيبي جو', 'Welcome to Tabibi Go', patient ? 'كمل بروفايلك عشان نرشحلك الخدمات المناسبة.' : 'اضبط مواعيدك ومناطقك عشان توصلك الطلبات.', patient ? 'Complete your profile to get the right suggestions.' : 'Set your hours and areas to receive requests.', new Date(user.createdAt.getTime() + MINUTE), 'system', null, true);
  }

  // updatedAt = the last thing that happened to the document (lists sort by it), never in the future
  const LATER = ['completedAt', 'cancelledAt', 'readAt', 'lastMessageAt', 'decidedAt', 'acceptedAt', 'closedAt', 'assignedAt', 'approvedAt', 'recordedAt', 'lastUpdatedAt'];
  for (const list of Object.values(out)) {
    for (const doc of list) {
      if (!doc.createdAt) doc.createdAt = now;
      const times = [doc.createdAt, ...LATER.map((key) => doc[key]).filter((value) => value instanceof Date)];
      if (Array.isArray(doc.events)) times.push(...doc.events.map((event) => event.createdAt));
      if (Array.isArray(doc.statusHistory)) times.push(...doc.statusHistory.map((entry) => entry.timestamp));
      doc.updatedAt = new Date(Math.min(Math.max(...times.map((t) => t.getTime())), now.getTime()));
    }
  }

  return { docs: out, accounts };
}

module.exports = { buildDemoData, generator };
