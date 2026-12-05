// HTTP layer for the direct-to-R2 document upload (see services/documentUpload.service.js).
// Both endpoints require the existing Client authentication; the backend owns validation and URL generation.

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
    console.error("Get Upload URL Error:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error."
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
    console.error("Complete Upload Error:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error."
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
      expiresAt: expiresAt || null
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
          version: document.version,
          previousDocumentId: document.previousDocumentId,
          uploadedAt: document.uploadedAt
        }
      }
    });
  } catch (error) {
    console.error("Proxy Upload Error:", error.message);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error."
    });
  }
};

module.exports = {
  getUploadUrl,
  completeUpload,
  proxyUpload
};
