const mongoose = require('mongoose');
const PatientProfile = require('../models/PatientProfile');
const PatientVerification = require('../models/PatientVerification');
const { httpError } = require('../utils/httpError');

// Every patient evidence mutation writes the same profile inside the transaction.
// This prevents snapshot-isolation write skew against submission and staff decisions.
async function lockPatientDraft(userId, session) {
  const profile = await PatientProfile.findOne({ userId }).session(session);
  if (!profile) throw httpError(404, 'Complete your profile first.', 'PROFILE_NOT_FOUND');
  if (profile.identityStatus === 'verified') throw httpError(409, 'Your identity is already verified.', 'ALREADY_VERIFIED');
  if (await PatientVerification.exists({ patientId: profile._id, status: 'pending' }).session(session)) {
    throw httpError(409, 'Identity documents are under review.', 'DOCUMENT_IN_REVIEW');
  }
  const result = await PatientProfile.updateOne({ _id: profile._id }, { $inc: { verificationRevision: 1 } }, { session, timestamps: false });
  if (result.matchedCount !== 1) throw httpError(409, 'Refresh your profile and try again.', 'VERIFICATION_CHANGED');
}

async function withPatientDraft(userId, work) {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      await lockPatientDraft(userId, session);
      return work(session);
    });
  } catch (error) {
    if (error.code === 20 || error.codeName === 'IllegalOperation') throw httpError(503, 'Verification requires a transaction-capable database.', 'TRANSACTIONS_REQUIRED');
    throw error;
  } finally {
    await session.endSession();
  }
}
module.exports = { lockPatientDraft, withPatientDraft };
