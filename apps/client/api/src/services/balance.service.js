const mongoose = require("mongoose");
const ProviderBalance = require("../models/ProviderBalance");
const Ledger = require("../models/Ledger");
const ProviderProfile = require("../models/ProviderProfile");

// Shared providerprofiles.balance (integer piastres) is the sole cash balance authority.
// Provider_Balances is retained for legacy commission configuration, never as a money source.
const fail = (message, statusCode) => Object.assign(new Error(message), { statusCode });
const balanceView = async (profile, session) => {
  const legacy = await ProviderBalance.findOne({ providerId: profile._id }).setOptions(session ? { session } : {});
  const balance = Number(profile.balance ?? 0) / 100;
  return { providerId: profile._id, providerUserId: profile.userId, balance,
    currency: 'EGP', commissionRate: legacy?.commissionRate ?? 0.15,
    isPaused: balance <= 0, lastUpdatedAt: profile.updatedAt };
};
const getOrCreateProviderBalance = async (providerUserId) => {
  const profile = await ProviderProfile.findOne({ userId: providerUserId });
  if (!profile) throw fail('Provider profile not found.', 404);
  return { balanceDoc: await balanceView(profile), profile };
};
const inTransaction = async (session, work) => {
  if (session) return work(session);
  const own = await mongoose.startSession();
  try { let result; await own.withTransaction(async () => { result = await work(own); }); return result; }
  finally { await own.endSession(); }
};
const post = async ({ providerId, amount, referenceId, type, note }, session) => {
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isSafeInteger(Math.round(amount * 100)))
    throw fail('Invalid amount.', 400);
  const piastres = Math.round(amount * 100) * (type === 'commission' ? -1 : 1);
  if (!piastres || !referenceId) throw fail('Invalid ledger amount or reference.', 400);
  const idempotencyKey = `${type === 'commission' ? 'commission' : 'topup'}:${referenceId}`;
  return inTransaction(session, async (tx) => {
    const opts = { session: tx };
    const existing = await Ledger.findOne({ idempotencyKey }).setOptions(opts);
    if (existing) {
      if (String(existing.providerId) !== String(providerId) || existing.amount !== piastres || existing.type !== type)
        throw fail('Ledger reference already used for another operation.', 409);
      const profile = await ProviderProfile.findById(providerId).setOptions(opts);
      if (!profile) throw fail('Provider profile not found.', 404);
      return { balanceDoc: await balanceView(profile, tx), ledgerEntry: existing };
    }
    const profile = await ProviderProfile.findOneAndUpdate({ _id: providerId }, { $inc: { balance: piastres } }, { ...opts, returnDocument: 'after' });
    if (!profile) throw fail('Provider profile not found.', 404);
    const [ledgerEntry] = await Ledger.create([{ providerId, type, amount: piastres,
      balanceAfter: profile.balance, reference: String(referenceId), idempotencyKey,
      referenceType: type === 'commission' ? 'booking' : 'topup_notice', referenceId,
      note, reason: note }], opts);
    return { balanceDoc: await balanceView(profile, tx), ledgerEntry };
  });
};
const deductCommission = ({ providerId, amount, bookingId, note = null }, session = null) =>
  post({ providerId, amount, referenceId: bookingId, type: 'commission', note: note || `Commission deducted for booking #${bookingId}` }, session);
const applyTopUp = ({ providerId, amount, topUpNoticeId, adminNote = null }, session = null) =>
  post({ providerId, amount, referenceId: topUpNoticeId, type: 'top_up', note: adminNote || `Top-up matched #${topUpNoticeId}` }, session);
module.exports = { getOrCreateProviderBalance, deductCommission, applyTopUp };
