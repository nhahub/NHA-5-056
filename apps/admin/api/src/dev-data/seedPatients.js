// Creates 6 fake patients (user + profile + identity submissions), so the patient review screens have data:
// three pending (3, 2 and 1 days old), one verified, one rejected, and one rejected who submitted again.
// Every fake account uses the email seed-patient-N@example.com and the phone +20101200NNNN, so --reset never
// touches real data. Photos are fake links under https://example.com/files/seed-patient-N/.
// Run it yourself:  npm run seed:patients            (does nothing if the fake data already exists)
//                   npm run seed:patients -- --reset (deletes ONLY the fake patients and what points to them)
// Development only: it refuses to run when NODE_ENV is production.

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const { DAY, HOUR } = require('../utils/time');
const User = require('../models/userModel');
const PatientProfile = require('../models/patientProfileModel');
const PatientVerification = require('../models/patientVerificationModel');
const Notification = require('../models/notificationModel');
const removeBookings = require('./bookingCleanup');

loadEnv();

const SEED_EMAIL = /^seed-patient-\d+@example\.com$/;
const phoneOf = (number) => `+20101200${String(number).padStart(4, '0')}`;
const photos = (number) => ({
  idDocumentUrl: `https://example.com/files/seed-patient-${number}/national-id.jpg`,
  selfieUrl: `https://example.com/files/seed-patient-${number}/selfie.jpg`,
});
const ago = (ms) => new Date(Date.now() - ms);

// submissions: oldest first. identityStatus follows the latest one (SCHEMA.md 5.3)
const PATIENTS = [
  { fullName: 'Salma Hassan', gender: 'female', birthYear: 1990, governorate: 'Cairo', area: 'Nasr City', submissions: [{ status: 'pending', at: 3 * DAY }] },
  { fullName: 'Karim Fathy', gender: 'male', birthYear: 1985, governorate: 'Giza', area: 'Dokki', submissions: [{ status: 'pending', at: 2 * DAY }] },
  { fullName: 'Hoda Mahmoud', gender: 'female', birthYear: 1958, governorate: 'Alexandria', area: 'Smouha', submissions: [{ status: 'pending', at: 1 * DAY }] },
  { fullName: 'Tarek Ali', gender: 'male', birthYear: 1979, governorate: 'Cairo', area: 'Maadi', submissions: [{ status: 'verified', at: 6 * DAY }] },
  {
    fullName: 'Rania Samy',
    gender: 'female',
    birthYear: 1995,
    governorate: 'Giza',
    area: 'Haram',
    submissions: [{ status: 'rejected', at: 5 * DAY, reason: 'The photo of the national ID is not clear.' }],
  },
  {
    fullName: 'Omar Nabil',
    gender: 'male',
    birthYear: 2001,
    governorate: 'Dakahlia',
    area: 'Mansoura',
    submissions: [
      { status: 'rejected', at: 4 * DAY, reason: 'The selfie does not show the face clearly.' },
      { status: 'pending', at: 12 * HOUR },
    ],
  },
];

const deleteSeedData = async () => {
  const users = await User.distinct('_id', { email: SEED_EMAIL });
  const profiles = await PatientProfile.distinct('_id', { userId: mongoose.trusted({ $in: users }) });
  // their fake bookings too (and the providers get those commissions back), or they would stay behind
  await removeBookings({ patientId: mongoose.trusted({ $in: profiles }) });
  await PatientVerification.deleteMany({ patientId: mongoose.trusted({ $in: profiles }) });
  await Notification.deleteMany({ userId: mongoose.trusted({ $in: users }) });
  await PatientProfile.deleteMany({ _id: mongoose.trusted({ $in: profiles }) });
  await User.deleteMany({ _id: mongoose.trusted({ $in: users }) });
  console.log(`Deleted ${users.length} fake patients and their data`);
};

const createSeedData = async () => {
  for (const [index, item] of PATIENTS.entries()) {
    const number = index + 1;
    const user = await User.create({
      role: 'patient',
      phone: phoneOf(number),
      email: `seed-patient-${number}@example.com`,
      phoneVerified: true,
    });
    const latest = item.submissions[item.submissions.length - 1];
    const profile = await PatientProfile.create({
      userId: user._id,
      fullName: item.fullName,
      dateOfBirth: new Date(Date.UTC(item.birthYear, 4, 15)),
      gender: item.gender,
      location: { governorate: item.governorate, area: item.area, address: `${number} Fake Street, ${item.area}` },
      // fake health data: it must NEVER appear in any Admin API answer (the Postman checks look for it)
      healthInfo: { conditions: ['seed-health-condition'], allergies: ['seed-allergy'], notes: 'seed-health-note' },
      identityStatus: latest.status,
      createdAt: ago(item.submissions[0].at + DAY),
    });
    for (const submission of item.submissions) {
      const createdAt = ago(submission.at);
      await PatientVerification.create({
        patientId: profile._id,
        ...photos(number),
        status: submission.status,
        rejectionReason: submission.reason,
        reviewedAt: submission.status === 'pending' ? undefined : new Date(createdAt.getTime() + 2 * HOUR),
        createdAt,
      });
    }
    const states = item.submissions.map((s) => s.status).join(' then ');
    console.log(`patient ${profile._id}  (${item.fullName}: ${states})`);
  }
};

runWithDatabase(
  'Seed',
  async () => {
    await Promise.all([User.init(), PatientProfile.init(), PatientVerification.init()]); // unique indexes first
    if (process.argv.includes('--reset')) await deleteSeedData();
    else if (await User.exists({ email: SEED_EMAIL })) {
      console.log('Fake patients already exist. Use: npm run seed:patients -- --reset');
      return;
    }
    await createSeedData();
    console.log('Done. 4 submissions are pending (oldest first: Salma, Karim, Hoda, Omar).');
  },
  { devOnly: true }
);
