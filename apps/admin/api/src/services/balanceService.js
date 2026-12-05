// Provider balances (Step 15): the list, one provider with its latest entries, manual adjustments, and the
// reconciliation that proves balances and ledger agree. Amounts are integer PIASTRES. A balance changes ONLY through
// postLedgerEntry (ledgerService.js), inside a transaction. The admin never takes commission (the Client API does).

const mongoose = require('mongoose');
const ProviderProfile = require('../models/providerProfileModel');
const Profession = require('../models/professionModel');
const BankTopup = require('../models/bankTopupModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const ledgerService = require('./ledgerService');
const { notify } = require('./notificationService');

const { trusted } = mongoose;
const PROVIDER_FIELDS = 'fullName isApproved professionId balance userId';

// { id, fullName, isApproved, profession { code, nameAr } } for many providers (one query for the professions)
const shapeProviders = async (profiles) => {
  const ids = [...new Set(profiles.map((p) => p.professionId).filter(Boolean).map(String))];
  const professions = await Profession.find({ _id: trusted({ $in: ids }) }).select('code nameAr').lean();
  const professionOf = new Map(professions.map((p) => [String(p._id), { code: p.code, nameAr: p.nameAr }]));
  return profiles.map((p) => ({
    provider: {
      id: p._id,
      fullName: p.fullName || null,
      isApproved: p.isApproved,
      profession: professionOf.get(String(p.professionId)) || null,
    },
    balance: p.balance,
  }));
};

const findProvider = async (providerId) => {
  const profile = await ProviderProfile.findById(providerId).select(PROVIDER_FIELDS).lean();
  if (!profile) throw new AppError('Provider not found', 404);
  return profile;
};

// GET /balance/providers?state=all|zero_or_negative|positive&q=&page=&limit=   (lowest balance first)
exports.listProviders = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.state === 'zero_or_negative') filter.balance = trusted({ $lte: 0 });
  if (query.state === 'positive') filter.balance = trusted({ $gt: 0 });
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q) filter.fullName = trusted({ $regex: `^${escapeRegex(q)}`, $options: 'i' });

  const [profiles, total] = await Promise.all([
    ProviderProfile.find(filter).select(PROVIDER_FIELDS).sort({ balance: 1, _id: 1 }).skip(skip).limit(limit).lean(),
    ProviderProfile.countDocuments(filter),
  ]);
  return { providers: await shapeProviders(profiles), total, page };
};

// GET /balance/providers/:providerId   the provider, its balance, pending top-ups and the 10 newest entries
exports.providerDetail = async (providerId) => {
  const profile = await findProvider(providerId);
  const [[shaped], pendingTopups, lastEntries] = await Promise.all([
    shapeProviders([profile]),
    BankTopup.countDocuments({ providerId: profile._id, status: 'pending' }),
    ledgerService.latestOf(profile._id),
  ]);
  return { ...shaped, pendingTopups, lastEntries };
};

// POST /balance/providers/:providerId/adjustments   { amount (not 0, piastres), reason, requestId }
// A manual correction. The balance may become negative. The same requestId twice is refused (409).
exports.adjust = async (ctx, providerId, { amount, reason, requestId }) => {
  const profile = await findProvider(providerId);
  let entry;
  try {
    entry = await inTransaction((session) =>
      ledgerService.postLedgerEntry(session, {
        providerId: profile._id,
        type: 'adjustment',
        amount,
        reason,
        createdBy: ctx.staff._id,
        idempotencyKey: `adjustment:${requestId}`,
      })
    );
  } catch (err) {
    if (err instanceof AppError && err.statusCode === 409) throw new AppError('This adjustment was already posted', 409);
    throw err;
  }

  await auditService.record(ctx, 'balance.adjusted', {
    target: profile._id,
    targetModel: 'ProviderProfile',
    meta: { amount, balanceAfter: entry.balanceAfter, reason },
  });
  await notify(profile.userId, 'balance_adjusted', {
    variant: amount > 0 ? 'credit' : 'debit',
    eventKey: `balance_adjusted:${entry._id}:${entry.createdAt.getTime()}`,
    vars: { amountPiastres: Math.abs(amount), reason },
  });
  const [shaped] = await ledgerService.shapeEntries([entry.toObject()]);
  return { entry: shaped, balanceAfter: entry.balanceAfter };
};

// GET /balance/reconciliation (read only): every provider balance must equal the sum of its ledger entries.
// One aggregation over the ledger, then the profiles in batches. At most 100 mismatches are listed.
exports.reconciliation = async () => {
  const sums = await ledgerService.sumsByProvider();
  const mismatches = [];
  let checkedProviders = 0;
  let mismatchCount = 0;
  const cursor = ProviderProfile.find({}).select('fullName balance').lean().cursor({ batchSize: 500 });
  for await (const profile of cursor) {
    checkedProviders += 1;
    const ledgerSum = sums.get(String(profile._id)) || 0;
    sums.delete(String(profile._id));
    if ((profile.balance || 0) !== ledgerSum) {
      mismatchCount += 1;
      if (mismatches.length < 100) {
        mismatches.push({ providerId: profile._id, fullName: profile.fullName || null, balance: profile.balance, ledgerSum, difference: (profile.balance || 0) - ledgerSum });
      }
    }
  }
  // ledger entries of a provider profile that does not exist any more
  for (const [providerId, ledgerSum] of sums) {
    mismatchCount += 1;
    if (mismatches.length < 100) mismatches.push({ providerId, fullName: null, balance: null, ledgerSum, difference: -ledgerSum });
  }
  return { checkedProviders, ok: mismatchCount === 0, mismatchCount, mismatches };
};
