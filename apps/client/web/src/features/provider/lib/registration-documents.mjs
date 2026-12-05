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
