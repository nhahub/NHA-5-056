// Creates 4 fake APPROVED providers and 8 service requests with their exams and cards (Step 14), so the service
// access screens have data: requested, in assessment, ready to approve, failed, approved with a published card,
// approved with a draft card, and revoked. Needs the professions and the five catalog services.
// Every fake account uses the email seed-access-provider-N@example.com and the phone +20101300NNNN (no other seed
// uses this prefix), so --reset never touches real data. Fake links only under https://example.com/.
// Run it yourself:  npm run seed:access            (does nothing if the fake data already exists)
//                   npm run seed:access -- --reset (deletes ONLY this seed's data, then creates it again)
// Development only: it refuses to run when NODE_ENV is production.

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const { DAY, HOUR } = require('../utils/time');
const User = require('../models/userModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderApplication = require('../models/providerApplicationModel');
const Profession = require('../models/professionModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const PracticalExam = require('../models/practicalExamModel');
const Service = require('../models/serviceModel');
const Notification = require('../models/notificationModel');
const LedgerEntry = require('../models/ledgerEntryModel');
const BankTopup = require('../models/bankTopupModel');
const removeBookings = require('./bookingCleanup');

loadEnv();

const { trusted } = mongoose;
const SEED_EMAIL = /^seed-access-provider-\d+@example\.com$/;
const phoneOf = (number) => `+20101300${String(number).padStart(4, '0')}`;
const ago = (ms) => new Date(Date.now() - ms);
const CODES = ['knee-treatment', 'back-neck-pain', 'post-fracture-surgery-rehab', 'home-injections-sampling', 'wound-care-dressing'];

const PROVIDERS = [
  { fullName: 'د. حسام الدين فريد', profession: 'physiotherapist', ratingAvg: 4.6, ratingCount: 12, years: 9 },
  { fullName: 'رحاب عبد الحميد', profession: 'physiotherapist', ratingAvg: 3.9, ratingCount: 5, years: 4 },
  { fullName: 'مروة صلاح', profession: 'nurse', ratingAvg: 4.8, ratingCount: 30, years: 11 },
  { fullName: 'إسلام منصور', profession: 'nurse', ratingAvg: null, ratingCount: 0, years: 2 },
];

// provider: index in PROVIDERS. exam: undefined, 'scheduled', 'passed' or 'failed'. card: undefined or its status.
const ACCESSES = [
  { provider: 0, code: 'knee-treatment', status: 'requested', requested: 3 * DAY },
  { provider: 0, code: 'back-neck-pain', status: 'in_assessment', requested: 4 * DAY, exam: 'scheduled' },
  { provider: 1, code: 'knee-treatment', status: 'in_assessment', requested: 6 * DAY, exam: 'passed' },
  { provider: 1, code: 'post-fracture-surgery-rehab', status: 'rejected', requested: 8 * DAY, reviewed: 5 * DAY, exam: 'failed' },
  { provider: 2, code: 'home-injections-sampling', status: 'approved', requested: 25 * DAY, reviewed: 20 * DAY, exam: 'passed', card: 'published' },
  { provider: 2, code: 'wound-care-dressing', status: 'requested', requested: 1 * DAY },
  { provider: 3, code: 'home-injections-sampling', status: 'approved', requested: 14 * DAY, reviewed: 10 * DAY, exam: 'passed', card: 'draft' },
  { provider: 3, code: 'wound-care-dressing', status: 'revoked', requested: 20 * DAY, reviewed: 15 * DAY, revoked: 2 * DAY, exam: 'passed', card: 'unpublished' },
];

const deleteSeedData = async () => {
  const users = await User.distinct('_id', { email: SEED_EMAIL });
  const profiles = await ProviderProfile.distinct('_id', { userId: trusted({ $in: users }) });
  const applications = await ProviderApplication.distinct('_id', { providerId: trusted({ $in: profiles }) });
  const accesses = await ProviderServiceAccess.distinct('_id', { providerId: trusted({ $in: profiles }) });
  // their fake bookings first (seed:bookings), with their commission entries
  await removeBookings({ providerId: trusted({ $in: profiles }) });
  await Promise.all([
    PracticalExam.deleteMany({ applicationId: trusted({ $in: applications }) }),
    Service.deleteMany({ serviceAccessId: trusted({ $in: accesses }) }),
    Notification.deleteMany({ userId: trusted({ $in: users }) }),
    BankTopup.deleteMany({ providerId: trusted({ $in: profiles }) }),
  ]);
  // LOUD: ledger entries are append-only and the model blocks every delete. A SEED may remove the fake entries of
  // its OWN fake providers through the native collection (seed:balance put them there). Nowhere else in the code.
  await LedgerEntry.collection.deleteMany({ providerId: { $in: profiles } });
  await ProviderServiceAccess.deleteMany({ _id: trusted({ $in: accesses }) });
  await ProviderApplication.deleteMany({ _id: trusted({ $in: applications }) });
  await ProviderProfile.deleteMany({ _id: trusted({ $in: profiles }) });
  await User.deleteMany({ _id: trusted({ $in: users }) });
  console.log(`Deleted ${users.length} fake service providers and their data`);
};

const createProviders = async (professions) => {
  const created = [];
  for (const [index, item] of PROVIDERS.entries()) {
    const number = index + 1;
    const professionId = professions[item.profession]._id;
    const user = await User.create({
      role: 'provider',
      phone: phoneOf(number),
      email: `seed-access-provider-${number}@example.com`,
      phoneVerified: true,
    });
    const profile = await ProviderProfile.create({
      userId: user._id,
      professionId,
      fullName: item.fullName,
      photoUrl: `https://example.com/files/seed-access-provider-${number}/photo.jpg`,
      yearsOfExperience: item.years,
      isApproved: true,
      ratingAvg: item.ratingAvg,
      ratingCount: item.ratingCount,
      serviceArea: { governorates: ['Cairo'], radiusKm: 15 },
    });
    const application = await ProviderApplication.create({
      providerId: profile._id,
      professionId,
      licenseNumber: `LIC-ACCESS-${number}`,
      licenseExpiry: new Date(Date.now() + 365 * DAY),
      status: 'approved',
      submittedAt: ago(60 * DAY),
      reviewedAt: ago(45 * DAY),
    });
    created.push({ profile, application });
  }
  return created;
};

const createAccesses = async (providers, catalogs) => {
  for (const [index, item] of ACCESSES.entries()) {
    const { profile, application } = providers[item.provider];
    const catalog = catalogs[item.code];
    const access = await ProviderServiceAccess.create({
      providerId: profile._id,
      catalogId: catalog._id,
      status: item.status,
      requestedAt: ago(item.requested),
      reviewedAt: item.reviewed ? ago(item.reviewed) : undefined,
      rejectionReason: item.status === 'rejected' ? 'Failed practical exam' : undefined,
      revokedAt: item.revoked ? ago(item.revoked) : undefined,
      revocationReason: item.status === 'revoked' ? 'Seed data for testing' : undefined,
    });

    if (item.exam) {
      const done = item.exam !== 'scheduled';
      const checklist = catalog.practicalChecklist.map((line, i) => ({
        item: line,
        passed: done ? !(item.exam === 'failed' && i === 1) : null, // the failed exam has one item false
      }));
      await PracticalExam.create({
        applicationId: application._id,
        serviceAccessId: access._id,
        examType: done ? 'offline' : 'online',
        scheduledAt: done ? ago(item.requested - 2 * DAY) : new Date(Date.now() + DAY), // the open one is tomorrow
        meetingUrl: done ? undefined : `https://example.com/meet/seed-access-${index + 1}`,
        location: done ? 'Tabibi Go office, Cairo' : undefined,
        status: done ? 'completed' : 'scheduled',
        result: done ? item.exam : 'pending',
        checklist,
      });
    }

    if (item.card) {
      const published = item.card === 'published';
      await Service.create({
        providerId: profile._id,
        catalogId: catalog._id,
        serviceAccessId: access._id,
        titleAr: catalog.nameAr,
        titleEn: catalog.nameEn,
        description: item.card === 'draft' ? undefined : `${catalog.nameAr} - fake card of seedServiceAccess.js`,
        price: item.card === 'draft' ? undefined : 150,
        durationMinutes: item.card === 'draft' ? undefined : 30, // one of the durationOptions of both nurse services
        status: item.card,
        publishedAt: published ? ago(item.reviewed - 2 * HOUR) : undefined,
      });
    }
    const extras = [item.exam && `exam ${item.exam}`, item.card && `${item.card} card`].filter(Boolean).join(', ');
    console.log(`access ${access._id}  (${PROVIDERS[item.provider].fullName}, ${item.code}: ${item.status}${extras ? `, ${extras}` : ''})`);
  }
};

runWithDatabase(
  'Seed',
  async () => {
    const [professionList, catalogList] = await Promise.all([
      Profession.find({ code: trusted({ $in: ['physiotherapist', 'nurse'] }) }).lean(),
      ServiceCatalog.find({ code: trusted({ $in: CODES }) }).lean(),
    ]);
    const professions = Object.fromEntries(professionList.map((p) => [p.code, p]));
    const catalogs = Object.fromEntries(catalogList.map((c) => [c.code, c]));
    if (!professions.physiotherapist || !professions.nurse || CODES.some((code) => !catalogs[code])) {
      console.log('Run npm run seed:professions and npm run seed:catalog first');
      process.exitCode = 1;
      return;
    }
    await Promise.all([User.init(), ProviderServiceAccess.init(), Service.init()]); // unique indexes first

    if (process.argv.includes('--reset')) await deleteSeedData();
    else if (await User.exists({ email: SEED_EMAIL })) {
      console.log('Fake service providers already exist. Use: npm run seed:access -- --reset');
      return;
    }
    const providers = await createProviders(professions);
    await createAccesses(providers, catalogs);
    console.log('Done. Open requests, oldest first: 3 (ready to approve), 2 (exam tomorrow), 1, then 6.');
  },
  { devOnly: true }
);
