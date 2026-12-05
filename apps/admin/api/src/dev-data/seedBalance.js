// FAKE MONEY DATA FOR TESTS ONLY. Gives the four fake providers of seed:access a welcome credit, one recorded
// top-up, two commissions (one balance ends negative) and three pending top-ups, so the balance screens have data.
// Everything is posted through postLedgerEntry inside a transaction, so balances and the ledger always agree.
// Run it yourself (after seed:access):  npm run seed:balance            (does nothing if its data already exists)
//                                       npm run seed:balance -- --reset (deletes ONLY this data, then creates it again)
// Development only: it refuses to run when NODE_ENV is production. Amounts are PIASTRES (20000 = 200 EGP).

const mongoose = require('mongoose');
const { loadEnv } = require('../config/env');
const { runWithDatabase } = require('../config/database');
const { DAY } = require('../utils/time');
const inTransaction = require('../utils/inTransaction');
const { postLedgerEntry } = require('../services/ledgerService');
const User = require('../models/userModel');
const ProviderProfile = require('../models/providerProfileModel');
const LedgerEntry = require('../models/ledgerEntryModel');
const BankTopup = require('../models/bankTopupModel');

loadEnv();

const { trusted } = mongoose;
const ACCESS_EMAIL = (n) => `seed-access-provider-${n}@example.com`; // the providers of seed:access
const ago = (ms) => new Date(Date.now() - ms);
const fakeBookingId = () => new mongoose.Types.ObjectId().toString(); // a made-up booking (no booking exists)

// The four providers of seed:access, in order P1..P4
const findProviders = async () => {
  const users = await User.find({ email: trusted({ $in: [1, 2, 3, 4].map(ACCESS_EMAIL) }) }).select('email').lean();
  const profiles = await ProviderProfile.find({ userId: trusted({ $in: users.map((u) => u._id) }) }).select('userId').lean();
  const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
  return [1, 2, 3, 4].map((n) => {
    const user = users.find((u) => u.email === ACCESS_EMAIL(n));
    return user ? byUser.get(String(user._id)) : null;
  });
};

const reset = async (ids) => {
  // LOUD: ledger entries are append-only and the model blocks every delete. A SEED may remove its own fake entries
  // through the native collection, filtered ONLY by its own four fake provider ids. Nowhere else in the code.
  await LedgerEntry.collection.deleteMany({ providerId: { $in: ids } });
  await BankTopup.deleteMany({ providerId: trusted({ $in: ids }) });
  // the balance goes back to 0 with the same filter (it was only ever made of the entries deleted above)
  await ProviderProfile.collection.updateMany({ _id: { $in: ids } }, { $set: { balance: 0 } });
  console.log('Deleted the fake money data of the 4 seed:access providers');
};

const post = (entry) => inTransaction((session) => postLedgerEntry(session, entry));

// A realistic history: the welcome credits 30 days ago, then a top-up and two commissions in the last week
const create = async ([p1, p2, p3, p4]) => {
  for (const profile of [p1, p2, p3, p4]) {
    await post({ providerId: profile._id, type: 'welcome_credit', amount: 5000, idempotencyKey: `welcome:${profile._id}`, createdAt: ago(30 * DAY) });
  }

  // P3: a top-up recorded 6 days ago, then (3 days ago) the commission of a 150 EGP booking at 10%
  await inTransaction(async (session) => {
    // recordedBy stays empty: no staff recorded it, the seed did
    const [topup] = await BankTopup.create(
      [{ providerId: p3._id, amount: 30000, transferReference: 'SEED-TRF-100', status: 'recorded', recordedAt: ago(6 * DAY), createdAt: ago(6 * DAY) }],
      { session }
    );
    await postLedgerEntry(session, {
      providerId: p3._id,
      type: 'top_up',
      amount: 30000,
      reference: String(topup._id),
      idempotencyKey: `topup:${topup._id}`,
      createdAt: ago(6 * DAY),
    });
  });
  const booking3 = fakeBookingId();
  await post({ providerId: p3._id, type: 'commission', amount: -1500, reference: booking3, meta: { bookingPrice: 150, rate: 0.1 }, idempotencyKey: `commission:${booking3}`, createdAt: ago(3 * DAY) });

  // P4 (2 days ago): a commission bigger than the balance: 5000 - 8000 = -3000
  const booking4 = fakeBookingId();
  await post({ providerId: p4._id, type: 'commission', amount: -8000, reference: booking4, meta: { bookingPrice: 800, rate: 0.1 }, idempotencyKey: `commission:${booking4}`, createdAt: ago(2 * DAY) });

  // Three pending top-ups (the provider says "I transferred"), oldest first: P1, P2, P3
  await BankTopup.create([
    { providerId: p1._id, amount: 20000, transferReference: 'SEED-TRF-001', createdAt: ago(3 * DAY) },
    { providerId: p2._id, amount: 50000, transferReference: 'SEED-TRF-002', createdAt: ago(2 * DAY) },
    { providerId: p3._id, amount: 100000, transferReference: 'SEED-TRF-003', createdAt: ago(1 * DAY) },
  ]);
};

runWithDatabase(
  'Seed',
  async () => {
    const providers = await findProviders();
    if (providers.some((p) => !p)) {
      console.log('Run npm run seed:access first');
      process.exitCode = 1;
      return;
    }
    await Promise.all([LedgerEntry.init(), BankTopup.init()]); // unique indexes first
    const ids = providers.map((p) => p._id);

    if (process.argv.includes('--reset')) await reset(ids);
    else if (await LedgerEntry.exists({ idempotencyKey: `welcome:${ids[0]}` })) {
      console.log('The fake money data already exists. Use: npm run seed:balance -- --reset');
      return;
    }
    await create(providers);
    const balances = await ProviderProfile.find({ _id: trusted({ $in: ids }) }).select('fullName balance').lean();
    balances.forEach((p) => console.log(`balance ${String(p.balance).padStart(6)} piastres  (${p.fullName})`));
    console.log('Done. Pending top-ups, oldest first: SEED-TRF-001, SEED-TRF-002, SEED-TRF-003.');
  },
  { devOnly: true }
);
