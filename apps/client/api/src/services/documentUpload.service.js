// T14F: one server-owned evidence path. A presigned PUT remains writable until expiry;
// persisting that same object key as reviewed evidence is unsafe. Old direct endpoints
// fail closed. The actual Client Web already uses the multipart proxy.
const { saveUserDocumentToR2 } = require('./document.service');
const { isR2Configured } = require('../config/r2');
const { httpError } = require('../utils/httpError');
const directUnavailable = user => {
  if (user.role === 'patient') throw httpError(400, 'Use secure identity upload.', 'SECURE_UPLOAD_REQUIRED');
  throw httpError(410, 'Direct evidence upload is retired. Use the secure multipart upload.', 'DIRECT_UPLOAD_RETIRED');
};
async function initiateDocumentUpload(user) { return directUnavailable(user); }
async function completeDocumentUpload(user) { return directUnavailable(user); }
async function proxyDocumentUpload(user, { file, documentType, replaceDocumentId = null, catalogId = null, serviceAccessId = null, expiresAt = null, advisoryConsent = false, missingOnly = false }) {
  if (catalogId || serviceAccessId) throw httpError(400, 'Use the service-specific document upload endpoint.', 'INVALID_SCOPE');
  if (!isR2Configured()) throw httpError(503, 'Object storage is not configured.', 'STORAGE_UNAVAILABLE');
  if (!file?.buffer) throw httpError(400, 'No file provided.', 'VALIDATION_ERROR');
  const document = await saveUserDocumentToR2(user, { file, documentType, replaceDocumentId, expiresAt, advisoryConsent, missingOnly });
  return document;
}
module.exports = { initiateDocumentUpload, completeDocumentUpload, proxyDocumentUpload };
