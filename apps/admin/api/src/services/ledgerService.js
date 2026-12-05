// The ledger (SCHEMA.md 4.16 and section 6). postLedgerEntry is the ONLY code in the Admin API that changes
// providerprofiles.balance, always together with a new ledger entry, inside a transaction (utils/inTransaction.js):
//   1. providerprofiles.findOneAndUpdate({ _id }, { $inc: { balance: amount } }, { returnDocument: 'after', session })
//   2. ledgerentries.create([{ ..., balanceAfter: updated.balance, idempotencyKey }], { session })
//   3. a duplicate idempotencyKey aborts the transaction (the entry was already posted: 409)
// Also here: reading the ledger. Amounts are integer PIASTRES everywhere.

const mongoose = require('mongoose');
const LedgerEntry = require('../models/ledgerEntryModel');
const ProviderProfile = require('../models/providerProfileModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');

const { trusted } = mongoose;
const populateStaff = { path: 'createdBy', select: 'name email role', options: { includeInactive: true } };

// Call it ONLY inside inTransaction, with its session. Returns the new ledger entry (with balanceAfter).
// createdAt is only for the fake-data seeds that rebuild a history (an API request never sends it).
exports.postLedgerEntry = async (session, { providerId, type, amount, reference, reason, createdBy, idempotencyKey, meta, createdAt }) => {
  if (!session) throw new Error('postLedgerEntry must run inside inTransaction (it needs the session)');
  const profile = await ProviderProfile.findOneAndUpdate(
    { _id: providerId },
    { $inc: { balance: amount } },
    { returnDocument: 'after', session }
  );
  if (!profile) throw new AppError('Provider not found', 404);
  try {
    const [entry] = await LedgerEntry.create(
      [{ providerId, type, amount, balanceAfter: profile.balance, reference, reason, createdBy, idempotencyKey, meta, createdAt }],
      { session }
    );
    return entry;
  } catch (err) {
    if (err.code === 11000) throw new AppError('This entry was already posted', 409); // the transaction is undone
    throw err;
  }
};

// The shape of an entry in every answer. Never the idempotencyKey.
const entryShape = (entry, providerOf) => {
  const provider = providerOf.get(String(entry.providerId));
  return {
    id: entry._id,
    provider: provider ? { id: provider._id, fullName: provider.fullName } : { id: entry.providerId, fullName: null },
    type: entry.type,
    amount: entry.amount,
    balanceAfter: entry.balanceAfter,
    reference: entry.reference || null,
    reason: entry.reason || null,
    createdBy: entry.createdBy || null, // null for entries made by the system
    meta: entry.meta || null,
    createdAt: entry.createdAt,
  };
};

// Ledger entries in the answer shape, with the provider names in one query
exports.shapeEntries = async (entries) => {
  const ids = [...new Set(entries.map((e) => String(e.providerId)))];
  const providers = await ProviderProfile.find({ _id: trusted({ $in: ids }) }).select('fullName').lean();
  const providerOf = new Map(providers.map((p) => [String(p._id), p]));
  return entries.map((entry) => entryShape(entry, providerOf));
};

// GET /balance/ledger?providerId=&type=&from=&to=&page=&limit=   (newest first; from inclusive, to exclusive)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.providerId !== undefined) filter.providerId = query.providerId;
  if (query.type !== undefined) filter.type = query.type;
  if (query.from !== undefined || query.to !== undefined) {
    const range = {};
    if (query.from !== undefined) range.$gte = new Date(query.from);
    if (query.to !== undefined) range.$lt = new Date(query.to);
    filter.createdAt = trusted(range);
  }

  const [entries, total] = await Promise.all([
    LedgerEntry.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).populate(populateStaff).lean(),
    LedgerEntry.countDocuments(filter),
  ]);
  return { entries: await exports.shapeEntries(entries), total, page };
};

// The 10 newest entries of one provider (GET /balance/providers/:providerId)
exports.latestOf = async (providerId) => {
  const entries = await LedgerEntry.find({ providerId }).sort({ createdAt: -1, _id: -1 }).limit(10).populate(populateStaff).lean();
  return exports.shapeEntries(entries);
};

// Sum of every entry per provider, for the reconciliation (one aggregation)
exports.sumsByProvider = async () => {
  const rows = await LedgerEntry.aggregate([{ $group: { _id: '$providerId', sum: { $sum: '$amount' } } }]);
  return new Map(rows.map((row) => [String(row._id), row.sum]));
};
