const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const { handleMemoryDocumentUpload, handleSmartDocumentUpload } = require("../middleware/memoryUpload.middleware");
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
router.use((req,res,next)=>{require("../utils/privateLocalFile").privateHeaders(res);next();});
router.use(authenticate);

// Opt-in advisory scan. No file or OCR text is saved by this endpoint.
const smart = require('../document-ai/preflight');
const { handle, httpError } = require('../utils/httpError');
router.get('/smart/config', authorizeRoles('provider'), (req,res)=>{res.set('Cache-Control','private, no-store');res.json({success:true,data:{enabled:smart.enabled(),background:require('../document-ai/advisory').enabled(),serviceBackground:require('../document-ai/advisory').serviceEnabled()}});});
router.post('/smart/preflight', authorizeRoles('provider'), smart.makeLimiter(), handleSmartDocumentUpload, handle(async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  if(req.body.consent !== 'true')throw httpError(400,'Explicit consent is required.','DOCUMENT_AI_CONSENT_REQUIRED');
  const requirements=await require('../services/document.service').getRequiredDocumentsStatus(req.user);
  const result=await smart.analyze(req.file,smart.candidatesFor(requirements));
  res.json({success:true,data:result});
}));

router.get('/smart/status', authorizeRoles('provider'), handle(async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  if(!require('../document-ai/advisory').enabled())return res.json({success:true,data:[]});
  res.json({success:true,data:await require('../document-ai/background').listForUser(req.user._id)});
}));

// Get required documents list with statuses
router.get("/requirements", getRequiredDocuments);

// Upload or replace a document: multipart in, stored in Cloudflare R2 (nothing is kept on this server)
router.post("/upload", handleMemoryDocumentUpload, uploadDocument);

// Retired direct-to-R2 evidence upload: fail closed; use the secure multipart path.
router.post("/upload-url", getUploadUrl);
router.post("/complete-upload", completeUpload);

// Backend proxy upload (bypasses CORS by uploading server-side to R2)
router.post("/proxy-upload", handleMemoryDocumentUpload, proxyUpload);


// Get list of uploaded documents
router.get("/my-documents", getMyDocuments);

// Get specific document metadata
router.get("/:documentId", getDocumentMetadata);

// Temporary presigned download URL (R2) or owner-authenticated legacy download
router.get("/:documentId/download-url", getDocumentDownloadUrl);

// Download or view authenticated document
router.get("/:documentId/download", downloadDocument);

// Delete document
router.delete("/:documentId", deleteDocument);

module.exports = router;
