'use strict';
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
// Only advisory metadata, never the evidence or human decision. This provisional pilot policy must
// be approved before commercial operation. No TTL index on identity verification records.
function activeConsent(ai, now = Date.now()) {
  const at = ai?.consentAt == null ? NaN : new Date(ai.consentAt).getTime();
  return ai?.consentVersion === "t14b-ai-v1" && Number.isFinite(at) && at <= now && now - at < RETENTION_MS;
}
function expiredFilter(now = new Date()) {
  return { ai: { $exists: true }, $or: [
    { 'ai.consentAt': { $lte: new Date(now.getTime() - RETENTION_MS) } },
    { 'ai.consentAt': { $exists: false } }, { 'ai.consentAt': null }, { 'ai.consentAt': { $gt: now } },
  ] };
}
async function purgeExpired({ Patient, Provider, Advisory }, now = new Date()) {
  const filter = expiredFilter(now);
  const opts = { timestamps: false };
  const patient = await Patient.updateMany(filter, { $unset: { ai: 1 } }, opts);
  const provider = await Provider.updateMany(filter, { $unset: { ai: 1 } }, opts);
  const advisory = await Advisory.deleteMany({ expiresAt: { $lte: now } });
  return { patient: patient.modifiedCount, provider: provider.modifiedCount, documents: advisory.deletedCount };
}
async function withdrawExisting(user, { Patient, Provider, Advisory, transaction }) {
  if (!user?._id || !['patient','provider'].includes(user.role)) throw new Error('Invalid verification scope');
  if (user.role === 'patient') {
    await Patient.updateMany({ patientUserId: user._id, ai: { $exists: true } }, { $unset: { ai: 1 } }, { timestamps: false });
    return;
  }
  await transaction(async session => {
    // Cancel open QR sessions: an earlier opt-in must not submit a new selfie after withdrawal.
    await Provider.updateMany({ userId: user._id, state: 'open' }, { $set: { state: 'cancelled' }, $unset: { ai: 1, secretHash: 1 } }, { session, timestamps: false });
    await Provider.updateMany({ userId: user._id, ai: { $exists: true } }, { $unset: { ai: 1 } }, { session, timestamps: false });
    await Advisory.deleteMany({ userId: user._id }, { session });
  });
}
function models() {
  return { Patient: require('../models/PatientVerification'), Provider: require('../models/ProviderIdentityCheck'), Advisory: require('../models/DocumentAdvisory'), transaction: work => require('mongoose').connection.transaction(work) };
}
const withdraw = user => withdrawExisting(user, models());
const purge = now => purgeExpired(models(), now);
module.exports = { RETENTION_MS, activeConsent, expiredFilter, purgeExpired, withdrawExisting, withdraw, purge };
