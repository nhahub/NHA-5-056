// Shared by the seed resets (seedBookings, seedPatients, seedServiceAccess): deletes the FAKE bookings that match the
// filter and undoes their commission ledger entries (the balance gets the amount back), so balances and the ledger
// still agree afterwards (GET /balance/reconciliation stays ok). Seeds only: never used by the API.

const mongoose = require('mongoose');
const Booking = require('../models/bookingModel');
const LedgerEntry = require('../models/ledgerEntryModel');
const ProviderProfile = require('../models/providerProfileModel');

module.exports = async (filter) => {
  const bookings = await Booking.find(filter).select('_id').lean();
  if (!bookings.length) return 0;
  const keys = bookings.map((booking) => `commission:${booking._id}`);
  const entries = await LedgerEntry.find({ idempotencyKey: mongoose.trusted({ $in: keys }) }).select('providerId amount').lean();

  // LOUD: ledger entries are append-only and balances change only through postLedgerEntry. A SEED may undo its own
  // FAKE commission entries through the native collections: the balance gets the amount back ($inc with the sign
  // reversed), then the entry is removed. Nowhere else in the code.
  for (const entry of entries) {
    await ProviderProfile.collection.updateOne({ _id: entry.providerId }, { $inc: { balance: -entry.amount } });
  }
  await LedgerEntry.collection.deleteMany({ idempotencyKey: { $in: keys } });
  await Booking.deleteMany({ _id: mongoose.trusted({ $in: bookings.map((booking) => booking._id) }) });
  return bookings.length;
};
