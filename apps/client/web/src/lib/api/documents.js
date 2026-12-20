/**
 * Document Upload API Client
 *
 * Uses the backend proxy upload route (POST /api/v1/documents/proxy-upload).
 * The backend receives the file, uploads it server-side to Cloudflare R2,
 * and persists the metadata in MongoDB. This avoids CORS issues that occur
 * when the browser attempts to PUT directly to the R2 presigned URL.
 */

import { apiRequest, ApiError } from './client';
import { uploadMultipart, validateDocumentFile } from './upload';

const DOCUMENTS_BASE = '/documents';

/**
 * Upload a document via the backend proxy.
 * Sends multipart/form-data to POST /api/v1/documents/proxy-upload.
 * The backend uploads to R2 and returns the saved document record.
 *
 * @param {File} file - The file to upload
 * @param {{ documentType: string, onProgress?: (percent: number) => void }} options
 */
export async function uploadDocument(file, { documentType, onProgress, signal } = {}) {
  validateDocumentFile(file);
  const data = await uploadMultipart(`${DOCUMENTS_BASE}/proxy-upload`, {
    documentType: documentType || 'general', file,
  }, { onProgress, signal });
  const doc = data?.data?.document;
  if (!data?.success || !(doc?.id || doc?._id)) {
    throw new ApiError({ status: 201, code: 'INVALID_RESPONSE', message: 'Upload succeeded but no document record was returned.' });
  }

  return {
    documentId: doc.id || doc._id,
    originalFileName: doc.originalFileName,
    mimeType: doc.mimeType,
    fileSize: doc.fileSize,
    status: doc.status,
    identityPreflight: doc.identityPreflight || null,
    // Read from a national ID photo: { birthDate, gender, nationalIdLast4, cardExpiresAt }, each optional
    cardRead: doc.cardRead || null,
    // profile fields that were empty and were filled from the ID card (dateOfBirth, gender)
    profileFilled: Array.isArray(doc.profileFilled) ? doc.profileFilled : [],
  };
}

/**
 * Get document metadata
 * GET /api/v1/documents/:documentId
 */
export async function getDocumentMetadata(documentId) {
  const response = await apiRequest(`${DOCUMENTS_BASE}/${documentId}`, {
    method: 'GET',
  });

  if (!response?.success || !response?.data) {
    throw new Error('Failed to get document metadata');
  }

  return response.data;
}

/**
 * Get presigned download URL
 * GET /api/v1/documents/:documentId/download-url
 */
export async function getDocumentDownloadUrl(documentId) {
  const response = await apiRequest(`${DOCUMENTS_BASE}/${documentId}/download-url`, {
    method: 'GET',
  });

  if (!response?.success || !response?.data) {
    throw new Error('Failed to get download URL');
  }

  return response.data.url;
}

/**
 * Delete document
 * DELETE /api/v1/documents/:documentId
 */
export async function deleteDocument(documentId) {
  const response = await apiRequest(`${DOCUMENTS_BASE}/${documentId}`, {
    method: 'DELETE',
  });

  if (!response?.success) {
    throw new Error('Failed to delete document');
  }

  return response;
}
