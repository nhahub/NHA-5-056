'use strict';
const AppError = require('../utils/appError');
const FIELDS = Object.freeze({ idDocument: ['idDocumentId','idDocumentKey','idDocumentSha256'], idBackDocument: ['idBackDocumentId','idBackDocumentKey','idBackDocumentSha256'], selfie: ['selfieDocumentId','selfieKey','selfieSha256'] });
const enabled = () => process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED === 'true';
const MAX_REUSE_MS = 7 * 24 * 60 * 60 * 1000;
function eligibleSlots(row, profile, now = Date.now()) {
  if (!enabled() || !row || !profile || row.status !== 'pending' || !row.patientUserId || String(row.patientUserId) !== String(profile.userId) || profile.identityStatus !== 'pending') return [];
  const submitted = row.submittedAt ? new Date(row.submittedAt).getTime() : NaN;
  if (!Number.isFinite(submitted) || submitted > now || now - submitted > MAX_REUSE_MS || !profile.dateOfBirth || row.identitySnapshot?.fullName !== profile.fullName || new Date(row.identitySnapshot?.dateOfBirth).getTime() !== new Date(profile.dateOfBirth).getTime()) return [];
  const slots = row.evidenceVersion === 2 ? Object.keys(FIELDS) : row.evidenceVersion === 1 ? ['idDocument','selfie'] : [];
  // Even a valid retained slot must be re-reviewed in the next submission.
  return slots.filter(slot => { const [id,key,sha] = FIELDS[slot]; return row[id] && row[key] && /^[a-f0-9]{64}$/.test(row[sha] || ''); });
}
function validateSelection(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 2 || new Set(value).size !== value.length || value.some(slot => typeof slot !== 'string' || !Object.hasOwn(FIELDS,slot))) throw new AppError('Invalid retained evidence selection.',400);
  return value;
}
function selectedSlots(row, profile, selection) {
  const keep = validateSelection(selection);
  if (!keep.length) return [];
  const eligible = eligibleSlots(row, profile);
  if (keep.length >= row.evidenceVersion + 1 || keep.some(slot => !eligible.includes(slot))) throw new AppError('Retained evidence is not eligible. Request fresh evidence instead.',409);
  return keep;
}
module.exports = { eligibleSlots, validateSelection, selectedSlots };
