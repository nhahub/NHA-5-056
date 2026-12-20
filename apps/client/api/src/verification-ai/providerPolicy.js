'use strict';
// A provider identity precheck is advisory and scoped to a single registration submission.
const OPEN = ['submitted','under_review','interview_required'];
const enabled = () => process.env.PROVIDER_IDENTITY_AI_ENABLED === 'true' && process.env.VERIFICATION_AI_ENABLED === 'true';
const same = (a,b) => a != null && b != null && String(a) === String(b);
const dateEqual = (a,b) => Boolean(a && b && Number.isFinite(new Date(a).getTime()) && new Date(a).getTime() === new Date(b).getTime());
const isEvidence = (d, type, userId) => Boolean(d && same(d.userId,userId) && d.documentType === type && d.isActiveVersion === true && !d.serviceAccessId && !d.serviceCatalogId && d.storageProvider === 'r2' && typeof d.storageKey === 'string' && d.storageKey.startsWith(`documents/providers/${userId}/${type}/`) && /^[a-f0-9]{64}$/.test(d.evidenceSha256 || '') && ['image/jpeg','image/png','image/webp'].includes(d.mimeType) && d.fileSize > 0 && d.fileSize <= 5*1024*1024 && ['pending','pending_review','approved','accepted','resubmitted_pending_review'].includes(d.status));
function current(row, app, profile, docs, shared) {
 if (!row || !app || !profile || profile.isApproved || !OPEN.includes(app.status) || !same(row.applicationId,app._id) || !same(row.providerId,app.providerId) || !same(row.providerId,profile._id) || !same(row.userId,profile.userId) || !dateEqual(row.submittedAt,app.submittedAt) || row.identitySnapshot?.fullName !== profile.fullName || docs.length !== 2 || shared.length !== 2) return false;
 const front=docs.find(d=>same(d._id,row.idDocumentId)); const back=docs.find(d=>same(d._id,row.idBackDocumentId));
 const sharedCurrent = (d,type) => shared.some(s=>same(s._id,d?._id)&&same(s.applicationId,row.applicationId)&&same(s.providerId,row.providerId)&&!s.serviceAccessId&&s.isActiveVersion!==false&&s.requirementKey===type&&s.fileUrl===d?.storageKey&&['pending','pending_review','approved','accepted','resubmitted_pending_review'].includes(s.status));
 return sharedCurrent(front,'national_id_front')&&sharedCurrent(back,'national_id_back')&&isEvidence(front,'national_id_front',row.userId) && isEvidence(back,'national_id_back',row.userId) && front.storageKey===row.idDocumentKey && back.storageKey===row.idBackDocumentKey && front.evidenceSha256===row.idDocumentSha256 && back.evidenceSha256===row.idBackDocumentSha256 && front.evidenceSha256!==back.evidenceSha256;
}
// Bound the number of superseded selfies retained for a single registration attempt.
// These private references are for reconciliation, not reusable identity evidence.
const MAX_SUPERSEDED = 3;
function canRecapture(row) {
 if (row?.state !== 'completed' || !/^[a-f0-9]{32}$/.test(row.captureId || '') || !/^[a-f0-9]{64}$/.test(row.selfieSha256 || '')) return false;
 const prefix = `documents/providers/${row.userId}/identity_selfie/`;
 const tail = typeof row.selfieKey === 'string' && row.selfieKey.startsWith(prefix) ? row.selfieKey.slice(prefix.length) : '';
 return /^\d+-[a-f0-9]{32}\.jpg$/.test(tail) && (row.supersededSelfies == null || (Array.isArray(row.supersededSelfies) && row.supersededSelfies.length < MAX_SUPERSEDED));
}
module.exports={OPEN,enabled,same,dateEqual,isEvidence,current,canRecapture,MAX_SUPERSEDED};
