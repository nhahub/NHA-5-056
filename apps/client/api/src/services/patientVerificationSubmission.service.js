const mongoose = require('mongoose');
const PatientProfile = require('../models/PatientProfile');
const PatientVerification = require('../models/PatientVerification');
const { UserDocument } = require('../models/UserDocument');
const { httpError, isObjectId } = require('../utils/httpError');

// What was read from the ID photos, for staff: birth date and gender from the front's number,
// card expiry from the back (or front), last 4 digits, and how many other accounts uploaded an
// ID with the same number. Nothing here blocks the submission; staff decide.
async function cardReadSnapshot(userId, idDoc, backDoc, session) {
  const front = idDoc.cardRead || {};
  const back = backDoc?.cardRead || {};
  const snapshot = {
    ...(front.birthDate ? { birthDate: front.birthDate } : {}),
    ...(front.gender ? { gender: front.gender } : {}),
    ...(front.nationalIdLast4 ? { nationalIdLast4: front.nationalIdLast4 } : {}),
    ...((back.cardExpiresAt || front.cardExpiresAt) ? { cardExpiresAt: back.cardExpiresAt || front.cardExpiresAt } : {})
  };
  if (front.nationalIdHash) {
    const others = await UserDocument.distinct('userId', { 'cardRead.nationalIdHash': front.nationalIdHash, userId: { $ne: userId } }).session(session);
    snapshot.otherAccounts = others.length;
  }
  return Object.keys(snapshot).length ? snapshot : null;
}

// The existing Admin API owns the final approval. Submitting moves the profile and the
// review record together. A competing submit/decision writes the same profile and must retry.
async function submitPatientVerification(userId, body = {}) {
  const { idDocumentId, selfieDocumentId, idBackDocumentId } = body || {};
  const needsBack = require('./patientVerificationPolicy').backRequired();
  if (needsBack && !idBackDocumentId) throw httpError(400, 'Upload the back of your national ID.', 'ID_BACK_REQUIRED');
  if (idBackDocumentId != null && !isObjectId(idBackDocumentId)) throw httpError(400, 'Invalid ID back document.', 'INVALID_ID_BACK');
  if (!isObjectId(idDocumentId) || !isObjectId(selfieDocumentId) || String(idDocumentId).toLowerCase() === String(selfieDocumentId).toLowerCase()) {
    throw httpError(400, 'Two distinct document IDs are required.', 'INVALID_DOCUMENT_IDS');
  }
  const ids = [idDocumentId, selfieDocumentId, ...(idBackDocumentId ? [idBackDocumentId] : [])];
  if (new Set(ids.map(id => String(id).toLowerCase())).size !== ids.length) throw httpError(400, 'Use distinct documents.', 'INVALID_DOCUMENT_IDS');
  // The automatic checks run first, outside the transaction (they take seconds): photos uploaded before the checks
  // existed are checked now, and a card that says something else than the profile stops here with the reason.
  const gate = require('../verification-ai/gate');
  await gate.prepareSubmission(userId, { idDocumentId, idBackDocumentId, selfieDocumentId });
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const profile = await PatientProfile.findOne({ userId }).session(session);
      if (!profile?.fullName?.trim() || !profile.dateOfBirth) throw httpError(400, 'Complete your name and date of birth first.', 'PROFILE_INCOMPLETE');
      // The Egyptian ID card is printed in Arabic: a name with no Arabic letters (often the email account's name,
      // taken at sign-up) can never match it, so it stops here instead of reaching staff
      if (!/[\u0600-\u06FF]/.test(profile.fullName)) throw httpError(400, 'Write your name in Arabic, exactly as on your ID card.', 'VERIFICATION_REJECTED', { issues: ['name_not_arabic'], retake: 'profile' });
      if (profile.identityStatus === 'verified') throw httpError(400, 'Your identity is already verified.', 'ALREADY_VERIFIED');
      const pending = await PatientVerification.exists({ patientId: profile._id, status: 'pending' }).session(session);
      if (pending) throw httpError(409, 'You already have a verification submission pending review.', 'PENDING_EXISTS');
      const scope = { userId, isActiveVersion: true, serviceAccessId: null, serviceCatalogId: null };
      // MongoDB transactions require sequential operations on a single session.
      const idDoc = await UserDocument.findOne({ ...scope, _id: idDocumentId }).session(session);
      const selfieDoc = await UserDocument.findOne({ ...scope, _id: selfieDocumentId }).session(session);
      const backDoc = idBackDocumentId ? await UserDocument.findOne({ ...scope, _id: idBackDocumentId }).session(session) : null;
      if (idBackDocumentId && (!backDoc || backDoc.documentType !== 'national_id_back' || !['image/jpeg','image/png','image/webp'].includes(backDoc.mimeType))) throw httpError(400, 'Upload a valid image of the back of your ID.', 'INVALID_ID_BACK');
      const evidence = [idDoc, selfieDoc, ...(backDoc ? [backDoc] : [])];
      if (!idDoc) throw httpError(404, 'ID document not found.', 'ID_DOCUMENT_NOT_FOUND');
      if (!selfieDoc) throw httpError(404, 'Selfie not found.', 'SELFIE_NOT_FOUND');
      for (const doc of [idDoc, ...(backDoc ? [backDoc] : [])]) {
        // Same rule as at upload: only a clear finding blocks; "unavailable" means staff review it.
        const problem = require('../document-ai/preflight').identityProblem(doc.identityPreflight);
        if (problem?.reason === 'photo') throw httpError(400, 'Upload a clear, unobscured identity document.', 'IDENTITY_DOCUMENT_REJECTED');
        if (problem) throw httpError(400, 'Identity text could not be read reliably.', 'IDENTITY_DOCUMENT_REJECTED');
      }
      if (idDoc.documentType !== 'national_id_front' || !require('./patientVerificationPolicy').validFrontType(idDoc.mimeType, needsBack || Boolean(backDoc))) throw httpError(400, 'Upload the front of your national ID.', 'INVALID_ID_DOCUMENT');
      if (selfieDoc.documentType !== 'profile_photo' || !['image/jpeg', 'image/png', 'image/webp'].includes(selfieDoc.mimeType)) throw httpError(400, 'The selfie must be an image.', 'INVALID_SELFIE');
      const capturePolicy = require('./patientCapturePolicy');
      if (capturePolicy.cameraRequired() && !capturePolicy.validId(selfieDoc.captureSessionId)) throw httpError(409, 'Capture a new selfie through the secure camera flow.', 'CAMERA_CAPTURE_REQUIRED');
      if (evidence.some(doc => doc.storageProvider !== 'r2' || !doc.storageKey)) throw httpError(400, 'Documents must be in private cloud storage.', 'INVALID_STORAGE');
      if (evidence.some(doc => !/^[a-f0-9]{64}$/.test(doc.evidenceSha256 || ''))) throw httpError(409, 'Please re-upload your documents using secure identity upload.', 'EVIDENCE_REUPLOAD_REQUIRED');
      if (new Set(evidence.map(d => d.storageKey)).size !== evidence.length || new Set(evidence.map(d => d.evidenceSha256)).size !== evidence.length) throw httpError(400, 'Use distinct ID and selfie images.', 'DUPLICATE_EVIDENCE');
      const reuse = require('./patientEvidenceReuse');
      const usedBefore = async docs => docs.length && await PatientVerification.exists({ $or: [{ idDocumentId: { $in: docs.map(d => d._id) } }, { selfieDocumentId: { $in: docs.map(d => d._id) } }, { idBackDocumentId: { $in: docs.map(d => d._id) } }] }).session(session);
      let previousVerificationId;
      if (await usedBefore(evidence)) {
        if (!reuse.enabled()) throw httpError(409, 'Upload new evidence for this verification attempt.', 'EVIDENCE_ALREADY_SUBMITTED');
        const latest = await PatientVerification.findOne({patientId:profile._id}).sort({createdAt:-1,_id:-1}).session(session).lean();
        const pairs = [[idDoc,'idDocument'],[selfieDoc,'selfie'],...(backDoc ? [[backDoc,'idBackDocument']] : [])];
        const retained = pairs.filter(([doc,slot]) => reuse.canReuse(doc,slot,latest,profile));
        const fresh = pairs.filter(([doc]) => !retained.some(([old]) => String(old._id) === String(doc._id))).map(([doc])=>doc);
        if (!retained.length || !fresh.length || fresh.some(doc => !(new Date(doc.uploadedAt).getTime() > new Date(latest.submittedAt).getTime())) || await usedBefore(fresh)) throw httpError(409, 'Upload new evidence for this verification attempt.', 'EVIDENCE_ALREADY_SUBMITTED');
        previousVerificationId = latest._id;
      }
      const result = await PatientProfile.updateOne({ _id: profile._id, identityStatus: { $ne: 'verified' } }, { $set: { identityStatus: 'pending' }, $inc: { verificationRevision: 1 }, $currentDate: { updatedAt: true } }, { session, timestamps: false });
      if (result.matchedCount !== 1) throw httpError(409, 'Your verification state changed. Refresh and try again.', 'VERIFICATION_CHANGED');
      // With required checks the face-check result goes with the submission, so staff see it at once.
      const ai = gate.submissionAi({ profile, idDoc, backDoc, selfieDoc }) ?? require('../verification-ai/contract').initialState(body.aiConsent);
      const cardRead = await cardReadSnapshot(userId, idDoc, backDoc, session);
      const [submission] = await PatientVerification.create([{
        patientId: profile._id, patientUserId: userId,
        idDocumentId: idDoc._id, selfieDocumentId: selfieDoc._id,
        idDocumentKey: idDoc.storageKey, selfieKey: selfieDoc.storageKey,
        ...(backDoc ? { idBackDocumentId: backDoc._id, idBackDocumentKey: backDoc.storageKey, idBackDocumentSha256: backDoc.evidenceSha256 } : {}),
        evidenceVersion: backDoc ? 2 : 1, idDocumentSha256: idDoc.evidenceSha256, selfieSha256: selfieDoc.evidenceSha256,
        identitySnapshot: { fullName: profile.fullName, dateOfBirth: profile.dateOfBirth },
        ...(cardRead ? { cardRead } : {}),
        status: 'pending', submittedAt: new Date(), ...(previousVerificationId ? {previousVerificationId} : {}), ...(ai ? { ai } : {}),
      }], { session });
      return { _id: submission._id, status: submission.status, submittedAt: submission.submittedAt };
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.patientId) throw httpError(409, 'You already have a verification submission pending review.', 'PENDING_EXISTS');
    if (error.code === 20 || error.codeName === 'IllegalOperation') throw httpError(503, 'Verification requires a transaction-capable database.', 'TRANSACTIONS_REQUIRED');
    throw error;
  } finally {
    await session.endSession();
  }
}
module.exports = { submitPatientVerification };
