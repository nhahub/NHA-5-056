// Creates fake providers with submitted applications and documents, so the review screens have data to test.
// It needs the professions: run npm run seed:professions first. The providers alternate physiotherapist / nurse,
// their documents follow the profession's requiredDocumentTypes (all pending), and the LAST submitted provider
// leaves one required type out, so the missing-document rule can be tested.
// Run it yourself:  npm run seed:providers            (does nothing if the fake data already exists)
//                   npm run seed:providers -- --reset (deletes ONLY the fake data, then creates it again)
// Development only: it refuses to run when NODE_ENV is production.

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const { DAY } = require('../utils/time');
const User = require('../models/userModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderApplication = require('../models/providerApplicationModel');
const ProviderDocument = require('../models/providerDocumentModel');
const Interview = require('../models/interviewModel');
const PracticalExam = require('../models/practicalExamModel');
const Notification = require('../models/notificationModel');
const Profession = require('../models/professionModel');

loadEnv();

// Every fake account uses this email pattern (and phones +2010110000NN), so --reset never touches real data
const SEED_EMAIL = /^seed-provider-\d+@example\.com$/;
const phoneOf = (number) => `+20101100${String(number).padStart(4, '0')}`;

// Professions alternate. Youssef is the last submitted one: one required document is left out on purpose.
// The last one stays a draft: it must NOT appear in the admin panel.
const PROVIDERS = [
  { fullName: 'Dr. Ahmed Samir', profession: 'physiotherapist', governorate: 'Cairo', years: 8, status: 'submitted', daysAgo: 3 },
  { fullName: 'Mona Adel', profession: 'nurse', governorate: 'Giza', years: 4, status: 'submitted', daysAgo: 2 },
  { fullName: 'Youssef Hany', profession: 'physiotherapist', governorate: 'Alexandria', years: 12, status: 'submitted', daysAgo: 1, leaveOut: 'syndicate_card' },
  { fullName: 'Nour Khaled', profession: 'nurse', governorate: 'Dakahlia', years: 2, status: 'draft', daysAgo: 0 },
];
const DEGREE = { physiotherapist: 'Bachelor of Physical Therapy', nurse: 'Bachelor of Nursing' };

const deleteSeedData = async () => {
  const users = await User.distinct('_id', { email: SEED_EMAIL });
  const profiles = await ProviderProfile.distinct('_id', { userId: mongoose.trusted({ $in: users }) });
  const applications = await ProviderApplication.distinct('_id', {
    providerId: mongoose.trusted({ $in: profiles }),
  });
  const inApplications = { applicationId: mongoose.trusted({ $in: applications }) };

  await Promise.all([
    ProviderDocument.deleteMany(inApplications),
    Interview.deleteMany(inApplications),
    PracticalExam.deleteMany(inApplications),
    Notification.deleteMany({ userId: mongoose.trusted({ $in: users }) }),
  ]);
  await ProviderApplication.deleteMany({ _id: mongoose.trusted({ $in: applications }) });
  await ProviderProfile.deleteMany({ _id: mongoose.trusted({ $in: profiles }) });
  await User.deleteMany({ _id: mongoose.trusted({ $in: users }) });
  console.log(`Deleted ${users.length} fake providers and their data`);
};

const createSeedData = async (professions) => {
  for (const [index, item] of PROVIDERS.entries()) {
    const number = index + 1;
    const profession = professions[item.profession];
    const professionId = profession._id;
    const user = await User.create({
      role: 'provider',
      phone: phoneOf(number),
      email: `seed-provider-${number}@example.com`,
      phoneVerified: true,
    });
    const profile = await ProviderProfile.create({
      userId: user._id,
      professionId,
      fullName: item.fullName,
      photoUrl: `https://example.com/files/seed-provider-${number}/photo.jpg`,
      bio: `${item.fullName} - test provider created by seedProviders.js`,
      yearsOfExperience: item.years,
      education: [{ degree: DEGREE[item.profession], institution: 'Cairo University', year: 2026 - item.years - 1 }],
      serviceArea: { governorates: [item.governorate], radiusKm: 10 },
    });
    const application = await ProviderApplication.create({
      providerId: profile._id,
      professionId,
      licenseNumber: `LIC-${1000 + number}`,
      licenseExpiry: new Date(Date.now() + 365 * DAY),
      status: item.status,
      submittedAt: item.status === 'draft' ? undefined : new Date(Date.now() - item.daysAgo * DAY),
    });
    const types = profession.requiredDocumentTypes.filter((type) => type !== item.leaveOut);
    await ProviderDocument.create(
      types.map((type) => ({
        applicationId: application._id,
        providerId: profile._id,
        documentType: type,
        fileUrl: `https://example.com/files/seed-provider-${number}/${type}.pdf`,
        fileName: `${type}.pdf`,
      }))
    );
    const note = item.leaveOut ? `, without ${item.leaveOut}` : '';
    console.log(`${item.status.padEnd(9)} application ${application._id}  (${item.fullName}, ${item.profession}${note})`);
  }
};

runWithDatabase(
  'Seed',
  async () => {
    const found = await Profession.find({ code: mongoose.trusted({ $in: ['physiotherapist', 'nurse'] }) }).lean();
    const professions = Object.fromEntries(found.map((p) => [p.code, p]));
    if (!professions.physiotherapist || !professions.nurse) {
      console.log('Run npm run seed:professions first');
      process.exitCode = 1;
      return;
    }

    if (process.argv.includes('--reset')) await deleteSeedData();
    else if (await User.exists({ email: SEED_EMAIL })) {
      console.log('Fake providers already exist. Use: npm run seed:providers -- --reset');
      return;
    }

    await createSeedData(professions);
    console.log('Done. Drafts are hidden from the admin panel on purpose.');
  },
  { devOnly: true }
);
