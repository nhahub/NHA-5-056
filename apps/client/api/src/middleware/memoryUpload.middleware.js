// Multipart document upload kept in memory (never written to this server's disk). Same rules as before:
// jpg/jpeg/png/webp/pdf, max 5 MB, and the real file signature must match the declared type.
// The controller then stores the bytes in Cloudflare R2.

const path = require("path");
const multer = require("multer");
const { validateFileBufferSignature, MAX_FILE_SIZE, ALLOWED_MIME_EXT_MAP } = require("./upload.middleware");

const createUpload = (extraLimits = {}) => multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 16, fieldSize: 4096, fieldNameSize: 100, parts: 18, ...extraLimits },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED_MIME_EXT_MAP[file.mimetype];
    if (!allowedExts || !allowedExts.includes(ext)) {
      const error = new Error(`File type ${ext} or MIME ${file.mimetype} is not allowed. Allowed types: jpg, jpeg, png, webp, pdf.`);
      error.statusCode = 400;
      return cb(error, false);
    }
    return cb(null, true);
  }
});

const handleUpload = upload => (req, res, next) => {
  upload.single("file")(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: `File exceeds maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`
        });
      }
      return res.status(err.statusCode || 400).json({ success: false, message: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file was uploaded." });
    }
    if (!validateFileBufferSignature(req.file.buffer.subarray(0, 16), req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: "File signature mismatch. The file content does not match its extension/MIME type."
      });
    }
    try { await require('../utils/evidenceScanner').scanEvidence(req.file.buffer); }
    catch (error) { return res.status(error.statusCode || 503).json({ success: false, code: error.code || 'EVIDENCE_SCAN_UNAVAILABLE', message: error.statusCode === 422 ? error.message : 'Evidence scanning is temporarily unavailable.' }); }
    return next();
  });
};

const handleMemoryDocumentUpload = handleUpload(createUpload());
const handleSmartDocumentUpload = handleUpload(createUpload({ fields: 1, fieldSize: 16, parts: 3, fieldNameSize: 32 }));
const { protectUpload } = require("./uploadProtection");
module.exports = { handleMemoryDocumentUpload: protectUpload(handleMemoryDocumentUpload), handleSmartDocumentUpload: protectUpload(handleSmartDocumentUpload) };
