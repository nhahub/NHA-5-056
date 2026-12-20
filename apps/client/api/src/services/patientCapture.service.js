const Capture = require('../models/PatientCaptureSession');
const { withPatientDraft } = require('./patientIdentityMutation.service');
const { saveUserDocumentToR2 } = require('./document.service');
const policy = require('./patientCapturePolicy');
const { httpError } = require('../utils/httpError');

function ensureEnabled() {
  if (!policy.cameraRequired()) throw httpError(404, 'Capture is not enabled.', 'CAPTURE_DISABLED');
}
async function issue(userId) {
  ensureEnabled();
  const credentials = policy.newCredentials();
  return withPatientDraft(userId, async session => {
    const now = Date.now();
    const previous = await Capture.findById(userId).session(session).lean();
    if (previous && now - new Date(previous.issuedAt).getTime() < policy.COOLDOWN_MS) {
      throw httpError(429, 'Wait before generating another QR code.', 'CAPTURE_RATE_LIMIT', { retryAfter: 15 });
    }
    const expiresAt = new Date(now + policy.TTL_MS);
    await Capture.updateOne({ _id: userId }, { $set: { captureId: credentials.captureId, secretHash: policy.digest(credentials.secret), state: 'open', issuedAt: new Date(now), expiresAt, documentId: null } }, { upsert: true, session });
    return { ...credentials, expiresAt };
  });
}
async function status(userId, captureId) {
  ensureEnabled();
  if (!policy.validId(captureId)) throw policy.unavailable();
  const row = await Capture.findOne({ _id: userId, captureId }).lean();
  return policy.publicStatus(row);
}
async function inspect(userId, credentials) {
  ensureEnabled();
  const row = await Capture.findById(userId).lean();
  policy.assertOpen(row, credentials);
  return { state: 'open', expiresAt: row.expiresAt };
}
async function cancel(userId, captureId) {
  ensureEnabled();
  if (!policy.validId(captureId)) throw policy.unavailable();
  await withPatientDraft(userId, async session => {
    await Capture.updateOne({ _id: userId, captureId, state: 'open' }, { $set: { state: 'cancelled' } }, { session });
  });
  return status(userId, captureId);
}
async function upload(user, credentials, file) {
  await inspect(user._id, credentials);
  if (user.role !== 'patient') throw httpError(403, 'Patient access required.', 'FORBIDDEN');
  if (file?.mimetype !== 'image/jpeg') throw httpError(400, 'Capture must be a JPEG image.', 'INVALID_CAPTURE');
  // Decode the entire image, cap decompressed pixels, strip metadata and normalize bytes.
  // A valid image and a session token do NOT prove liveness or genuine camera provenance.
  let normalized;
  let sharp;
  try { sharp = require('sharp'); } catch (_) { throw httpError(503, 'Camera processing is unavailable.', 'CAPTURE_PROCESSING_UNAVAILABLE'); }
  try {
    const pipeline = sharp(file.buffer, { limitInputPixels: 12_000_000, failOn: 'error' });
    const meta = await pipeline.metadata();
    if (meta.format !== 'jpeg' || meta.width < 320 || meta.height < 320) throw new Error('invalid image');
    normalized = await pipeline.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer();
  } catch (_) { throw httpError(400, 'Use a clear camera image and try again.', 'INVALID_CAPTURE'); }
  const { captureId } = credentials;
  const saved = await saveUserDocumentToR2(user, {
    documentType: 'profile_photo',
    file: { buffer: normalized, originalname: 'selfie.jpg', mimetype: 'image/jpeg', size: normalized.length },
    captureSessionId: captureId,
    beforePersist: async session => {
      // The evidence mutation holds the same profile transaction lock as submit/review.
      // Revalidate after R2 upload; cancel/expiry/reissue/concurrent capture cannot commit stale evidence.
      const row = await Capture.findById(user._id).session(session).lean();
      policy.assertOpen(row, credentials);
    },
    afterPersist: async (doc, session) => {
      const result = await Capture.updateOne({ _id: user._id, captureId, state: 'open', expiresAt: { $gt: new Date() } }, { $set: { state: 'completed', documentId: doc._id, expiresAt: new Date(Date.now() + policy.RECEIPT_TTL_MS), secretHash: policy.digest(policy.newCredentials().secret) } }, { session });
      if (result.matchedCount !== 1) throw policy.unavailable();
    },
  });
  return { documentId: String(saved._id), state: 'completed' };
}
module.exports = { issue, status, inspect, cancel, upload };
