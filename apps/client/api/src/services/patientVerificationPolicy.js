// Shared patient access policy: document upload, AI advice and staff approval are distinct.
function evaluatePatientEligibility(profile = {}) {
  const missingFields = [];
  if (typeof profile.fullName !== 'string' || !profile.fullName.trim()) missingFields.push('fullName');
  if (!profile.dateOfBirth) missingFields.push('dateOfBirth');
  if (!profile.gender) missingFields.push('gender');
  if (typeof profile.location?.governorate !== 'string' || !profile.location.governorate.trim()) missingFields.push('governorate');
  if (![profile.location?.city, profile.location?.area].some(value => typeof value === 'string' && value.trim())) missingFields.push('city');
  const identityStatus = profile.identityStatus || 'none';
  return {
    completeness: Math.round((5 - missingFields.length) * 20),
    missingFields,
    identityStatus,
    bookingEligible: missingFields.length === 0 && identityStatus === 'verified',
  };
}

// Legacy uploads could mark a profile pending without ever creating a submission.
// Never infer approval from documents or downgrade a historically verified account.
function effectiveVerificationStatus(profileStatus, pending, latest) {
  if (profileStatus === 'verified') return 'verified';
  if (pending) return 'pending';
  if (latest?.status === 'rejected' || profileStatus === 'rejected') return 'rejected';
  return 'none';
}

const backRequired = () => process.env.PATIENT_ID_BACK_REQUIRED === 'true';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
function validFrontType(mimeType, needsBack = backRequired()) {
  return IMAGE_TYPES.includes(mimeType) || (!needsBack && mimeType === 'application/pdf');
}
function draftFromDocuments(documents, latest, profile) {
  const after = latest ? new Date(latest.submittedAt || latest.createdAt).getTime() : null;
  // Fail closed when a historical submission has no usable timestamp.
  const result = { idDocument: null, selfie: null, ...(backRequired() ? { idBackDocument: null } : {}) };
  if (latest && !Number.isFinite(after)) return result;
  for (const doc of documents) {
    if (!doc.isActiveVersion || doc.storageProvider !== 'r2' || !doc.storageKey || doc.serviceAccessId || doc.serviceCatalogId) continue;
    if (!/^[a-f0-9]{64}$/.test(doc.evidenceSha256 || "")) continue;
    const slot = doc.documentType === 'national_id_front' ? 'idDocument' : doc.documentType === 'national_id_back' && backRequired() ? 'idBackDocument' : doc.documentType === 'profile_photo' ? 'selfie' : null;
    const capturePolicy = require('./patientCapturePolicy');
    if (slot === 'selfie' && capturePolicy.cameraRequired() && !capturePolicy.validId(doc.captureSessionId)) continue;
    if (!slot || result[slot]) continue;
    const reused = after !== null && require('./patientEvidenceReuse').canReuse(doc, slot, latest, profile);
    if (after !== null && !(new Date(doc.uploadedAt).getTime() > after) && !reused) continue;
    if (slot === 'idDocument' ? !validFrontType(doc.mimeType) : !IMAGE_TYPES.includes(doc.mimeType)) continue;
    result[slot] = { documentId: String(doc._id), fileName: doc.originalFileName, mimeType: doc.mimeType, fileSize: doc.fileSize, ...(reused ? { retainedForReview: true } : {}) };
  }
  return result;
}
module.exports = { evaluatePatientEligibility, effectiveVerificationStatus, draftFromDocuments, backRequired, validFrontType };
