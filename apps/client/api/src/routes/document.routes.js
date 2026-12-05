const express = require("express");
const router = express.Router();
const { authenticate } = require("../middleware/auth.middleware");
const { handleMemoryDocumentUpload } = require("../middleware/memoryUpload.middleware");
const {
  getRequiredDocuments,
  uploadDocument,
  getMyDocuments,
  getDocumentMetadata,
  downloadDocument,
  getDocumentDownloadUrl,
  deleteDocument
} = require("../controllers/document.controller");
const {
  getUploadUrl,
  completeUpload,
  proxyUpload
} = require("../controllers/documentUpload.controller");

// All document endpoints require authentication
router.use(authenticate);

// Get required documents list with statuses
router.get("/requirements", getRequiredDocuments);

// Upload or replace a document: multipart in, stored in Cloudflare R2 (nothing is kept on this server)
router.post("/upload", handleMemoryDocumentUpload, uploadDocument);

// Direct-to-R2 upload: get a presigned PUT URL, upload to R2, then confirm
router.post("/upload-url", getUploadUrl);
router.post("/complete-upload", completeUpload);

// Backend proxy upload (bypasses CORS by uploading server-side to R2)
router.post("/proxy-upload", handleMemoryDocumentUpload, proxyUpload);


// Get list of uploaded documents
router.get("/my-documents", getMyDocuments);

// Get specific document metadata
router.get("/:documentId", getDocumentMetadata);

// Temporary presigned download URL (R2) or a static URL (legacy local file)
router.get("/:documentId/download-url", getDocumentDownloadUrl);

// Download or view authenticated document
router.get("/:documentId/download", downloadDocument);

// Delete document
router.delete("/:documentId", deleteDocument);

module.exports = router;
