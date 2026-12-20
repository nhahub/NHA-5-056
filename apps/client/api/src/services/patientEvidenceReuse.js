'use strict';
// Only a staff-marked slot of the latest rejected submission may be reused.
// A new identity review remains mandatory. No client-provided approval or AI result is inherited.
const FIELDS = Object.freeze({
  idDocument: ['idDocumentId', 'idDocumentKey', 'idDocumentSha256'],
  idBackDocument: ['idBackDocumentId', 'idBackDocumentKey', 'idBackDocumentSha256'],
  selfie: ['selfieDocumentId', 'selfieKey', 'selfieSha256'],
});
const MAX_REUSE_MS = 7 * 24 * 60 * 60 * 1000;
const enabled = () => process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED === 'true';
const equal = (a,b) => a != null && b != null && String(a) === String(b);
const date = value => value == null ? NaN : new Date(value).getTime();
function allowedSlots(latest, profile, now = Date.now()) {
  if (!enabled() || !latest || !profile || profile.identityStatus !== 'rejected' || latest.status !== 'rejected' || !latest.reviewedBy || !equal(latest.patientId, profile._id) || !equal(latest.patientUserId, profile.userId)) return [];
  if (latest.identitySnapshot?.fullName !== profile.fullName || !Number.isFinite(date(profile.dateOfBirth)) || date(latest.identitySnapshot?.dateOfBirth) !== date(profile.dateOfBirth)) return [];
  const submitted = date(latest.submittedAt), reviewed = date(latest.reviewedAt);
  if (!Number.isFinite(submitted) || !Number.isFinite(reviewed) || submitted > reviewed || reviewed > now || now - submitted > MAX_REUSE_MS) return [];
  const slots = latest.evidenceVersion === 2 ? Object.keys(FIELDS) : latest.evidenceVersion === 1 ? ['idDocument', 'selfie'] : [];
  const keep = latest.reusableEvidenceSlots;
  if (!Array.isArray(keep) || !keep.length || keep.length >= slots.length || new Set(keep).size !== keep.length || keep.some(slot => !slots.includes(slot))) return [];
  return keep;
}
function canReuse(doc, slot, latest, profile, now) {
  if (!allowedSlots(latest, profile, now).includes(slot) || !doc) return false;
  const uploaded = date(doc.uploadedAt);
  const clock = now ?? Date.now();
  if (!Number.isFinite(uploaded) || uploaded > date(latest.submittedAt) || clock - uploaded > MAX_REUSE_MS) return false;
  const [id,key,sha] = FIELDS[slot];
  return equal(doc.userId, latest.patientUserId) && doc.isActiveVersion === true && doc.storageProvider === 'r2' && !doc.serviceAccessId && !doc.serviceCatalogId && equal(doc._id, latest[id]) && Boolean(doc.storageKey) && doc.storageKey === latest[key] && /^[a-f0-9]{64}$/.test(doc.evidenceSha256 || '') && doc.evidenceSha256 === latest[sha];
}
module.exports = { enabled, allowedSlots, canReuse, MAX_REUSE_MS };
