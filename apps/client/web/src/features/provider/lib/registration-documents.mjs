const formatsByMime = { 'image/jpeg': ['jpg','jpeg'], 'image/png': ['png'], 'image/webp': ['webp'], 'application/pdf': ['pdf'] };
export function documentFileError(file, requirement, expiry, now = Date.now()) {
  const formats = requirement.acceptedFormats?.length ? requirement.acceptedFormats.map(f=>f.toLowerCase()) : Object.values(formatsByMime).flat();
  const ext = file?.name?.split('.').pop().toLowerCase();
  const allowed = formats.includes(ext) || (['jpeg','jpg'].includes(ext) && formats.some(f=>['jpeg','jpg'].includes(f)));
  if (!file || !allowed || !formatsByMime[file.type]?.includes(ext)) return 'fileType';
  if (!file.size || file.size > Math.min(5, requirement.maxSizeMb || 5)*1024*1024) return 'tooLarge';
  if ((requirement.expiryRequired || expiry) && (!expiry || !Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= now)) return 'expiry';
  return null;
}
export function invalidDocumentExpiry(requirement, now = Date.now()) {
  const docs = requirement.documents?.length ? requirement.documents : requirement.documentId ? [requirement] : [];
  return docs.some(doc => (requirement.expiryRequired && !doc.expiresAt) || (doc.expiresAt && (!Number.isFinite(Date.parse(doc.expiresAt)) || Date.parse(doc.expiresAt) <= now)));
}

/**
 * Why a sent document still needs the provider: it expired, or it needs an expiry date it was sent without.
 * Rejected and missing documents are not expiry problems; they need a new file anyway.
 */
export function documentExpiryProblem(requirement, now = Date.now()) {
  if (requirement.status !== 'pending_review' && requirement.status !== 'approved') return null;
  const docs = requirement.documents?.length ? requirement.documents : requirement.documentId ? [requirement] : [];
  if (docs.some(doc => doc.expiresAt && Number.isFinite(Date.parse(doc.expiresAt)) && Date.parse(doc.expiresAt) <= now)) return 'expired';
  if (requirement.expiryRequired && docs.some(doc => !doc.expiresAt)) return 'missingExpiry';
  return null;
}

/**
 * Where a document sits on the provider's list: `action` (rejected, a required one not sent yet, or an expiry
 * problem), `review` (waiting for the admin), `accepted`, or `optional` (an optional one not sent yet).
 */
export function documentGroup(requirement, now = Date.now()) {
  if (requirement.status === 'rejected' || documentExpiryProblem(requirement, now)) return 'action';
  if (requirement.status === 'pending_review') return 'review';
  if (requirement.status === 'approved') return 'accepted';
  return requirement.required ? 'action' : 'optional';
}
