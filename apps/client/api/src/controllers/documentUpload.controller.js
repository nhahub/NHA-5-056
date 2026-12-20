// Compatibility endpoints for retired direct PUT and the supported secure multipart path.

const {
  initiateDocumentUpload,
  completeDocumentUpload,
  proxyDocumentUpload
} = require("../services/documentUpload.service");

// POST /api/documents/upload-url
const getUploadUrl = async (req, res) => {
  try {
    const { documentType, fileName, mimeType, fileSize, replaceDocumentId, catalogId, serviceCatalogId, serviceAccessId, expiresAt } = req.body;

    const result = await initiateDocumentUpload(req.user, {
      documentType,
      fileName,
      mimeType,
      fileSize,
      replaceDocumentId: replaceDocumentId || null,
      catalogId: serviceCatalogId || catalogId || null,
      serviceAccessId: serviceAccessId || null,
      expiresAt: expiresAt || null
    });

    return res.status(200).json({
      success: true,
      message: "Upload URL generated successfully.",
      data: result
    });
  } catch (error) {
    console.error("Get Upload URL Error:", error.code || error.name);
    return res.status(error.statusCode || 500).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      message: error.statusCode && error.statusCode < 500 ? error.message : "Internal server error."
    });
  }
};

// POST /api/documents/complete-upload
const completeUpload = async (req, res) => {
  try {
    const { uploadToken, fileName } = req.body;

    const { document, duplicate } = await completeDocumentUpload(req.user, { uploadToken, fileName });

    return res.status(duplicate ? 200 : 201).json({
      success: true,
      message: duplicate ? "Document already recorded." : "Document uploaded successfully.",
      data: {
        document: {
          id: document._id,
          documentType: document.documentType,
          originalFileName: document.originalFileName,
          mimeType: document.mimeType,
          fileSize: document.fileSize,
          status: document.status,
          version: document.version,
          previousDocumentId: document.previousDocumentId,
          uploadedAt: document.uploadedAt
        }
      }
    });
  } catch (error) {
    console.error("Complete Upload Error:", error.code || error.name);
    return res.status(error.statusCode || 500).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      message: error.statusCode && error.statusCode < 500 ? error.message : "Internal server error."
    });
  }
};

// POST /api/documents/proxy-upload
// Backend proxy upload that bypasses CORS by uploading server-side to R2
// Accepts multipart/form-data with file + documentType field
const proxyUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file was uploaded."
      });
    }

    const { documentType, replaceDocumentId, catalogId, serviceCatalogId, serviceAccessId, expiresAt } = req.body;

    const document = await proxyDocumentUpload(req.user, {
      file: req.file,
      documentType: documentType || 'general',
      replaceDocumentId: replaceDocumentId || null,
      catalogId: serviceCatalogId || catalogId || null,
      serviceAccessId: serviceAccessId || null,
      expiresAt: expiresAt || null,
      advisoryConsent: req.body.advisoryConsent === "true",
      missingOnly: req.user.role === "provider" && req.body.missingOnly === "true"
    });

    return res.status(201).json({
      success: true,
      message: "Document uploaded successfully.",
      data: {
        document: {
          id: document._id,
          documentType: document.documentType,
          originalFileName: document.originalFileName,
          mimeType: document.mimeType,
          fileSize: document.fileSize,
          status: document.status,
          identityPreflight: document.identityPreflight || undefined,
          // What was read from a national ID (birth date, gender, last 4 digits) for the patient to confirm.
          cardRead: require("../utils/cardRead").publicCardRead(document.cardRead),
          // profile fields that were empty and were filled from the ID card
          ...(Array.isArray(document.profileFilled) && document.profileFilled.length ? { profileFilled: document.profileFilled } : {}),
          version: document.version,
          previousDocumentId: document.previousDocumentId,
          uploadedAt: document.uploadedAt
        }
      }
    });
  } catch (error) {
    console.error("Proxy Upload Error:", error.code || error.name);
    return res.status(error.statusCode || 500).json({
      success: false,
      ...(error.code ? { code: error.code } : {}),
      // What to fix (fixed codes from the automatic check).
      ...require("../utils/checkErrors").publicCheckFields(error),
      message: (error.statusCode && error.statusCode < 500) || require("../utils/checkErrors").isCheckUnavailable(error) ? error.message : "Internal server error."
    });
  }
};

module.exports = {
  getUploadUrl,
  completeUpload,
  proxyUpload
};
