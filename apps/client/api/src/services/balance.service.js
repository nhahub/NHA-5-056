const ProviderBalance = require("../models/ProviderBalance");
const Ledger = require("../models/Ledger");
const TopUpNotice = require("../models/TopUpNotice");
const ProviderProfile = require("../models/ProviderProfile");

// Money boundary (SCHEMA.md section 6, docs/database/DATABASE_ARCHITECTURE.md): this app keeps EGP in its own
// Provider_Balances collection and in its API responses (the provider screens show EGP), while the two SHARED
// places store integer piastres - providerprofiles.balance (the Admin API's provider balance) and every
// ledgerentries row. 1 EGP = 100 piastres, so the conversion happens only here, at the boundary.
const toPiastres = (egp) => Math.round(Number(egp || 0) * 100);
const toEgp = (piastres) => Number(piastres || 0) / 100;

/**
 * Get or initialize ProviderBalance
 */
const getOrCreateProviderBalance = async (providerUserId) => {
  const profile = await ProviderProfile.findOne({ userId: providerUserId });
  if (!profile) {
    const error = new Error("Provider profile not found.");
    error.statusCode = 404;
    throw error;
  }

  let balanceDoc = await ProviderBalance.findOne({ providerId: profile._id });
  if (!balanceDoc) {
    // profile.balance is the shared, piastres value the Admin API maintains; this collection keeps EGP.
    balanceDoc = await ProviderBalance.create({
      providerId: profile._id,
      providerUserId,
      balance: toEgp(profile.balance),
      commissionRate: 0.15,
      isPaused: toEgp(profile.balance) <= 0
    });
  }

  // Sync isPaused flag
  const isPaused = balanceDoc.balance <= 0;
  if (balanceDoc.isPaused !== isPaused) {
    balanceDoc.isPaused = isPaused;
    await balanceDoc.save();
  }

  return { balanceDoc, profile };
};

/**
 * Deduct commission on completed booking and create ledger entry
 */
const deductCommission = async ({ providerId, amount, bookingId, note = null }, session = null) => {
  const opts = session ? { session } : {};
  let balanceDoc = await ProviderBalance.findOne({ providerId }).setOptions(opts);
  if (!balanceDoc) {
    const profile = await ProviderProfile.findById(providerId).setOptions(opts);
    balanceDoc = new ProviderBalance({
      providerId,
      providerUserId: profile ? profile.userId : null,
      balance: profile ? toEgp(profile.balance) : 0,
      commissionRate: 0.15
    });
  }

  balanceDoc.balance = Math.round((balanceDoc.balance - amount) * 100) / 100;
  balanceDoc.isPaused = balanceDoc.balance <= 0;
  balanceDoc.lastUpdatedAt = new Date();
  await balanceDoc.save(opts);

  // Sync the SHARED provider balance: providerprofiles.balance is integer piastres for both APIs.
  await ProviderProfile.findByIdAndUpdate(
    providerId,
    { $set: { balance: toPiastres(balanceDoc.balance) } },
    opts
  );

  // Write the immutable ledger entry in the shared contract form (SCHEMA.md 4.16): piastres, the shared type
  // value and the idempotency key that makes a retry a no-op instead of a second entry.
  const [ledgerEntry] = await Ledger.create(
    [
      {
        providerId,
        type: "commission",
        amount: -toPiastres(amount),
        balanceAfter: toPiastres(balanceDoc.balance),
        reference: String(bookingId),
        idempotencyKey: `commission:${bookingId}`,
        referenceType: "booking",
        referenceId: bookingId,
        note: note || `Commission deducted for booking #${bookingId}`
      }
    ],
    opts
  );

  return { balanceDoc, ledgerEntry };
};

/**
 * Apply topup to provider balance
 */
const applyTopUp = async ({ providerId, amount, topUpNoticeId, adminNote = null }, session = null) => {
  const opts = session ? { session } : {};
  let balanceDoc = await ProviderBalance.findOne({ providerId }).setOptions(opts);
  if (!balanceDoc) {
    const profile = await ProviderProfile.findById(providerId).setOptions(opts);
    balanceDoc = new ProviderBalance({
      providerId,
      providerUserId: profile ? profile.userId : null,
      balance: 0,
      commissionRate: 0.15
    });
  }

  balanceDoc.balance = Math.round((balanceDoc.balance + amount) * 100) / 100;
  balanceDoc.isPaused = balanceDoc.balance <= 0;
  balanceDoc.lastUpdatedAt = new Date();
  await balanceDoc.save(opts);

  await ProviderProfile.findByIdAndUpdate(
    providerId,
    { $set: { balance: toPiastres(balanceDoc.balance) } },
    opts
  );

  const [ledgerEntry] = await Ledger.create(
    [
      {
        providerId,
        type: "top_up",
        amount: toPiastres(amount),
        balanceAfter: toPiastres(balanceDoc.balance),
        reference: String(topUpNoticeId),
        idempotencyKey: `topup:${topUpNoticeId}`,
        referenceType: "topup_notice",
        referenceId: topUpNoticeId,
        note: adminNote || `Top-up matched #${topUpNoticeId}`
      }
    ],
    opts
  );

  return { balanceDoc, ledgerEntry };
};

module.exports = {
  getOrCreateProviderBalance,
  deductCommission,
  applyTopUp
};
