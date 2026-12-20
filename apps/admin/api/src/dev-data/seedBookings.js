// Creates 24 FAKE bookings over the last 40 days between the fake patients (seed:patients) and the four fake
// providers (seed:access), so the bookings monitor and the reports have data. Every completed or rated booking also
// gets its commission ledger entry (10%), posted through postLedgerEntry inside a transaction, dated at completedAt.
// Run it yourself (after seed:patients, seed:access and seed:balance):
//   npm run seed:bookings            (does nothing if its bookings already exist)
//   npm run seed:bookings -- --reset (deletes ONLY these bookings, gives their commissions back, then creates them again)
// Development only: it refuses to run when NODE_ENV is production. Prices are EGP; ledger amounts are piastres.

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const { DAY, MINUTE } = require('../utils/time');
const inTransaction = require('../utils/inTransaction');
const { postLedgerEntry } = require('../services/ledgerService');
const User = require('../models/userModel');
const PatientProfile = require('../models/patientProfileModel');
const ProviderProfile = require('../models/providerProfileModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const Service = require('../models/serviceModel');
const Booking = require('../models/bookingModel');
const removeBookings = require('./bookingCleanup');

loadEnv();

const { trusted } = mongoose;
const RATE = 0.1;
const now = Date.now();
const ago = (ms) => new Date(now - ms);
const later = (ms) => new Date(now + ms);
const PATIENT_EMAIL = (n) => `seed-patient-${n}@example.com`;
const PROVIDER_EMAIL = (n) => `seed-access-provider-${n}@example.com`;

// p: provider 1..4 (P1, P2 physiotherapists; P3, P4 nurses). created: days ago. at: scheduledAt (a Date).
// Two completed ones are older than 31 days, so a monthly report has two months.
const PLAN = [
  { p: 3, code: 'home-injections-sampling', status: 'completed', created: 38, at: ago(37 * DAY), price: 150 },
  { p: 1, code: 'knee-treatment', status: 'completed', created: 35, at: ago(33 * DAY), price: 450.5 },
  { p: 2, code: 'back-neck-pain', status: 'completed', created: 25, at: ago(24 * DAY), price: 380 },
  { p: 3, code: 'wound-care-dressing', status: 'completed', created: 20, at: ago(19 * DAY), price: 220 },
  { p: 4, code: 'home-injections-sampling', status: 'completed', created: 18, at: ago(17 * DAY), price: 130 },
  { p: 1, code: 'back-neck-pain', status: 'completed', created: 14, at: ago(12 * DAY), price: 400 },
  { p: 3, code: 'home-injections-sampling', status: 'completed', created: 10, at: ago(9 * DAY), price: 175.25 },
  { p: 2, code: 'post-fracture-surgery-rehab', status: 'completed', created: 6, at: ago(5 * DAY), price: 600 },
  { p: 1, code: 'knee-treatment', status: 'rated', created: 30, at: ago(29 * DAY), price: 500 },
  { p: 3, code: 'home-injections-sampling', status: 'rated', created: 22, at: ago(21 * DAY), price: 160 },
  { p: 4, code: 'wound-care-dressing', status: 'rated', created: 12, at: ago(11 * DAY), price: 240 },
  { p: 2, code: 'knee-treatment', status: 'rated', created: 8, at: ago(6 * DAY), price: 350 },
  { p: 1, code: 'post-fracture-surgery-rehab', status: 'pending_provider', created: 1, at: later(2 * DAY), price: 550 },
  { p: 3, code: 'home-injections-sampling', status: 'pending_provider', created: 0, at: later(2 * DAY), price: 145 },
  { p: 2, code: 'back-neck-pain', status: 'confirmed', created: 3, at: later(2 * DAY), price: 420 },
  { p: 4, code: 'home-injections-sampling', status: 'confirmed', created: 2, at: later(3 * DAY), price: 125 },
  { p: 1, code: 'knee-treatment', status: 'upcoming', created: 5, at: later(1 * DAY), price: 480 },
  { p: 3, code: 'wound-care-dressing', status: 'upcoming', created: 4, at: later(1 * DAY), price: 260 },
  { p: 2, code: 'knee-treatment', status: 'in_progress', created: 2, at: ago(30 * MINUTE), price: 390 },
  { p: 4, code: 'wound-care-dressing', status: 'provider_rejected', created: 16, at: ago(15 * DAY), price: 200, rejectionReason: 'I am not available at this time.' },
  { p: 1, code: 'back-neck-pain', status: 'provider_rejected', created: 9, at: ago(8 * DAY), price: 330, rejectionReason: 'The address is outside my service area.' },
  { p: 3, code: 'home-injections-sampling', status: 'cancelled', created: 27, at: ago(25 * DAY), price: 140, cancelledBy: 'patient', cancelReason: 'I found another appointment.' },
  { p: 2, code: 'post-fracture-surgery-rehab', status: 'cancelled', created: 15, at: ago(14 * DAY), price: 580, cancelledBy: 'provider', cancelReason: 'An emergency came up.' },
  { p: 4, code: 'home-injections-sampling', status: 'cancelled', created: 7, at: ago(6 * DAY), price: 120, cancelledBy: 'system', cancelReason: 'The provider did not answer in time.' },
];
const DONE = ['completed', 'rated'];

const profilesOf = async (Model, emails) => {
  const users = await User.find({ email: trusted({ $in: emails }) }).select('email').lean();
  const profiles = await Model.find({ userId: trusted({ $in: users.map((u) => u._id) }) }).select('userId').lean();
  const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
  return emails.map((email) => {
    const user = users.find((u) => u.email === email);
    return user ? byUser.get(String(user._id)) : null;
  });
};

runWithDatabase(
  'Seed',
  async () => {
    const patients = await profilesOf(PatientProfile, [1, 2, 3, 4, 5, 6].map(PATIENT_EMAIL));
    const providers = await profilesOf(ProviderProfile, [1, 2, 3, 4].map(PROVIDER_EMAIL));
    if (patients.some((p) => !p) || providers.some((p) => !p)) {
      console.log('Run npm run seed:patients and npm run seed:access first');
      process.exitCode = 1;
      return;
    }
    const catalogs = Object.fromEntries(
      (await ServiceCatalog.find({ code: trusted({ $in: [...new Set(PLAN.map((b) => b.code))] }) }).lean()).map((c) => [c.code, c])
    );
    const fakeFilter = {
      patientId: trusted({ $in: patients.map((p) => p._id) }),
      providerId: trusted({ $in: providers.map((p) => p._id) }),
    };

    if (process.argv.includes('--reset')) {
      console.log(`Deleted ${await removeBookings(fakeFilter)} fake bookings and gave their commissions back`);
    } else if (await Booking.exists(fakeFilter)) {
      console.log('The fake bookings already exist. Use: npm run seed:bookings -- --reset');
      return;
    }

    // The published card of seed:access (P3, home-injections-sampling): bookings of it come from the card
    const p3Access = await ProviderServiceAccess.findOne({ providerId: providers[2]._id, catalogId: catalogs['home-injections-sampling']._id }).lean();
    const p3Card = p3Access ? await Service.findOne({ serviceAccessId: p3Access._id }).lean() : null;

    for (const [index, item] of PLAN.entries()) {
      const provider = providers[item.p - 1];
      const catalog = catalogs[item.code];
      const fromCard = item.p === 3 && item.code === 'home-injections-sampling' && p3Card;
      const durationMinutes = catalog.durationOptions[index % catalog.durationOptions.length];
      const done = DONE.includes(item.status);
      const createdAt = item.created ? ago(item.created * DAY) : ago(2 * 60 * MINUTE);
      const booking = await Booking.create({
        patientId: patients[index % patients.length]._id,
        providerId: provider._id,
        source: fromCard ? 'service' : 'request',
        serviceId: fromCard ? p3Card._id : undefined,
        requestId: fromCard ? undefined : new mongoose.Types.ObjectId(), // made up: servicerequests is Client-only
        offerId: fromCard ? undefined : new mongoose.Types.ObjectId(),
        catalogId: catalog._id,
        deliveryMode: 'home_visit',
        price: item.price,
        address: `${index + 1} Fake Street, Test City (seed data)`,
        scheduledAt: item.at,
        durationMinutes,
        status: item.status,
        paymentMethod: 'cash',
        paymentStatus: done ? 'paid_cash' : 'unpaid',
        cancelledBy: item.cancelledBy,
        cancelReason: item.cancelReason,
        rejectionReason: item.rejectionReason,
        completedAt: done ? new Date(item.at.getTime() + durationMinutes * MINUTE) : undefined,
        createdAt,
      });
      if (done) {
        // the commission the Client API takes when a booking completes: 10% of the price, in piastres
        await inTransaction((session) =>
          postLedgerEntry(session, {
            providerId: provider._id,
            type: 'commission',
            amount: -Math.round(item.price * 100 * RATE),
            reference: String(booking._id),
            meta: { bookingPrice: item.price, rate: RATE },
            idempotencyKey: `commission:${booking._id}`,
            createdAt: booking.completedAt,
          })
        );
      }
    }
    console.log(`Done. ${PLAN.length} bookings, ${PLAN.filter((b) => DONE.includes(b.status)).length} commission entries posted.`);
  },
  { devOnly: true }
);
