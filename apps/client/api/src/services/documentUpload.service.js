// Hybrid direct-to-R2 upload for the Client backend.
//
// The browser never talks to MongoDB and the backend never handles the file bytes:
//   1. POST /documents/upload-url   -> validate the request, then return a short-lived presigned PUT URL
//      plus an HMAC-signed upload token. The object key is generated here, never accepted from the client.
//   2. the browser PUTs the bytes straight to Cloudflare R2.
//   3. POST /documents/complete-upload -> verify the token, HEAD the object in R2 to check it really exists,
//      that its size matches and that its real content matches the declared type, then persist the document
//      metadata (and bridge provider documents). Idempotent: completing twice never duplicates a document.
//
// SECURITY: presigned URLs and object keys are treated as sensitive. They are returned to the caller but
// never logged and never stored in the database.

const { UserDocument } = require("../models/UserDocument");
const ProviderProfile = require("../models/ProviderProfile");
const ProviderApplication = require("../models/ProviderApplication");
const r2 = require("./r2.service");
const { syncProviderDocuments } = require("./providerDocument.service");
const { fileProblem } = require("./documentRules.service");
const { saveRemoteUserDocument, resolveUserDocumentRule } = require("./document.service");
const { validateFileBufferSignature } = require("../middleware/upload.middleware");
const {
  R2_CONFIG,
  MAX_FILE_SIZE,
  isR2Configured,
  isAllowedMime,
  extensionMatchesMime,
  buildObjectKey,
  signUploadToken,
  verifyUploadToken
} = require("../config/r2");

const appError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const requireConfigured = () => {
  if (!isR2Configured()) {
    throw appError("Object storage is not configured.", 503);
  }
};

// The user must own the profile the documents belong to (provider ownership check before any URL is issued).
const assertOwnership = async (user) => {
  if (user.role === "provider") {
    const provider = await ProviderProfile.findOne({ userId: user._id });
    if (!provider) throw appError("Provider profile not found. Complete your profile first.", 404);
    return provider;
  }
  return null;
};

/**
 * Step 1-7 of the client upload flow: validate the request and return the temporary upload target.
 */
const initiateDocumentUpload = async (
  user,
  { documentType, fileName, mimeType, fileSize, replaceDocumentId = null, catalogId = null, serviceAccessId = null, expiresAt = null }
) => {
  if (catalogId || serviceAccessId) throw appError("Use the service-specific document upload endpoint.", 400);
  requireConfigured();

  if (!documentType) throw appError("documentType is required.", 400);
  if (!fileName || typeof fileName !== "string") throw appError("fileName is required.", 400);

  const normalizedMime = String(mimeType || "").toLowerCase();
  if (!isAllowedMime(normalizedMime)) {
    throw appError(
      `File type ${normalizedMime || "unknown"} is not allowed. Allowed types: jpg, jpeg, png, webp, pdf.`,
      400
    );
  }
  if (!extensionMatchesMime(fileName, normalizedMime)) {
    throw appError("The file extension does not match the declared MIME type.", 400);
  }

  const size = Number(fileSize);
  if (!Number.isFinite(size) || size <= 0) throw appError("fileSize must be a positive number.", 400);
  if (size > MAX_FILE_SIZE) {
    throw appError(`File exceeds the maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`, 400);
  }

  await assertOwnership(user);

  // Validate the document category / type against the user's role and profession.
  // resolveUserDocumentRule throws a 400 when the type is not allowed for this user.
  const matchedRule = await resolveUserDocumentRule(user, documentType);
  if (user.role === "provider" && !catalogId && !serviceAccessId) {
    if (matchedRule.scope === "service") throw appError("Use the service-specific document workflow.", 400);
    const issue = fileProblem(matchedRule, { originalname: fileName, size: fileSize });
    if (issue) throw appError(issue, 400);
    if ((matchedRule.expiryRequired || expiresAt) && (!expiresAt || !Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) throw appError("A future document expiry date is required.", 400);
  }

  // Server-controlled, unpredictable key. The extension follows the validated MIME type, never the input.
  const scope = user.role === "provider" ? "providers" : "patients";
  const objectKey = buildObjectKey({
    scope,
    ownerId: user._id,
    documentType: matchedRule.documentType,
    mimeType: normalizedMime
  });

  const uploadUrl = await r2.createUploadUrl({ key: objectKey, contentType: normalizedMime });

  // Binds the server-generated key to this user so completion never trusts a client-supplied key.
  const uploadToken = signUploadToken({
    v: 1,
    k: objectKey,
    u: String(user._id),
    t: matchedRule.documentType,
    m: normalizedMime,
    s: size,
    n: fileName,
    x: expiresAt || null,
    r: replaceDocumentId || null,
    c: catalogId || null,
    a: serviceAccessId || null,
    e: Math.floor(Date.now() / 1000) + R2_CONFIG.uploadExpiresSeconds
  });

  return {
    uploadUrl,
    objectKey,
    uploadToken,
    expiresIn: R2_CONFIG.uploadExpiresSeconds,
    requiredHeaders: { "Content-Type": normalizedMime },
    maxFileSize: MAX_FILE_SIZE
  };
};

/**
 * Steps 9-12: verify the uploaded object in R2 and persist the document metadata.
 */
const completeDocumentUpload = async (user, { uploadToken, fileName }) => {
  requireConfigured();

  const payload = verifyUploadToken(uploadToken);
  if (payload.u !== String(user._id)) {
    throw appError("This upload token does not belong to the authenticated user.", 403);
  }

  if (payload.c || payload.a) throw appError("Use the service-specific document upload endpoint.", 400);

  // Idempotent: a repeated completion (same object key) returns the existing document instead of creating
  // a duplicate row/version.
  const existing = await UserDocument.findOne({ userId: user._id, storageKey: payload.k });
  if (existing) {
    return { document: existing, duplicate: true };
  }

  const head = await r2.headObject(payload.k);
  if (!head) throw appError("The uploaded file was not found in storage.", 404);

  const failUpload = async (message) => {
    try {
      await r2.deleteObject(payload.k); // never leave an invalid object behind
    } catch (err) {
      console.warn("Could not remove invalid R2 object:", err.name || err.message);
    }
    throw appError(message, 400);
  };

  if (Number(head.ContentLength) !== Number(payload.s)) {
    await failUpload("The uploaded file size does not match the declared size.");
  }

  const headMime = String(head.ContentType || "").split(";")[0].trim().toLowerCase();
  if (headMime && headMime !== payload.m) {
    await failUpload("The uploaded file type does not match the declared type.");
  }

  // Validate the actual bytes (magic numbers), not only the declared extension/MIME.
  const firstBytes = await r2.readFirstBytes(payload.k, 16);
  if (!validateFileBufferSignature(firstBytes, payload.m)) {
    await failUpload("File signature mismatch. The file content does not match its extension/MIME type.");
  }

  const document = await saveRemoteUserDocument(user, {
    documentType: payload.t,
    replaceDocumentId: payload.r,
    serviceCatalogId: payload.c || null,
    serviceAccessId: payload.a || null,
    fileMeta: {
      originalFileName: payload.n,
      expiresAt: payload.x || null,
      storedFileName: String(payload.k).split("/").pop(),
      mimeType: payload.m,
      fileSize: payload.s,
      storageKey: payload.k,
      storageProvider: "r2"
    }
  });

  // Keep the Admin review bridge in step for general onboarding docs (service docs sync on apply/replace).
  if (user.role === "provider" && !payload.c && !payload.a) {
    try {
      const provider = await ProviderProfile.findOne({ userId: user._id });
      const application = provider
        ? await ProviderApplication.findOne({ providerId: provider._id }).sort({ createdAt: -1 })
        : null;
      if (provider && application && application.status !== "draft") {
        await syncProviderDocuments({
          providerId: provider._id,
          applicationId: application._id,
          userId: user._id
        });
      }
    } catch (err) {
      console.warn("Provider document bridge failed (safe to retry):", err.message);
    }
  }

  return { document, duplicate: false };
};

/**
 * Proxy upload: accepts file buffer from multipart upload, uploads to R2 server-side, then saves metadata.
 * This bypasses CORS issues by handling the entire upload flow on the backend.
 */
const proxyDocumentUpload = async (
  user,
  { file, documentType, replaceDocumentId = null, catalogId = null, serviceAccessId = null, expiresAt = null }
) => {
  if (catalogId || serviceAccessId) throw appError("Use the service-specific document upload endpoint.", 400);
  requireConfigured();

  if (!file || !file.buffer) {
    throw appError("No file provided.", 400);
  }

  const fileName = file.originalname;
  const mimeType = file.mimetype;
  const fileSize = file.size;

  // Validate using same rules as direct upload
  const normalizedMime = String(mimeType || "").toLowerCase();
  if (!isAllowedMime(normalizedMime)) {
    throw appError(
      `File type ${normalizedMime || "unknown"} is not allowed. Allowed types: jpg, jpeg, png, webp, pdf.`,
      400
    );
  }
  if (!extensionMatchesMime(fileName, normalizedMime)) {
    throw appError("The file extension does not match the declared MIME type.", 400);
  }

  if (fileSize > MAX_FILE_SIZE) {
    throw appError(`File exceeds the maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB.`, 400);
  }

  await assertOwnership(user);

  // Validate the document category / type against the user's role and profession
  const matchedRule = await resolveUserDocumentRule(user, documentType);
  if (user.role === "provider" && !catalogId && !serviceAccessId) {
    if (matchedRule.scope === "service") throw appError("Use the service-specific document workflow.", 400);
    const issue = fileProblem(matchedRule, { originalname: fileName, size: fileSize });
    if (issue) throw appError(issue, 400);
    if ((matchedRule.expiryRequired || expiresAt) && (!expiresAt || !Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) throw appError("A future document expiry date is required.", 400);
  }

  // Server-controlled, unpredictable key
  const scope = user.role === "provider" ? "providers" : "patients";
  const objectKey = buildObjectKey({
    scope,
    ownerId: user._id,
    documentType: matchedRule.documentType,
    mimeType: normalizedMime
  });

  // Upload directly to R2 from backend
  await r2.putObject({
    key: objectKey,
    body: file.buffer,
    contentType: normalizedMime,
    contentLength: fileSize
  });

  // Save document metadata
  const document = await saveRemoteUserDocument(user, {
    documentType: matchedRule.documentType,
    replaceDocumentId,
    serviceCatalogId: catalogId,
    serviceAccessId,
    fileMeta: {
      originalFileName: fileName,
      expiresAt: expiresAt || null,
      storedFileName: String(objectKey).split("/").pop(),
      mimeType: normalizedMime,
      fileSize,
      storageKey: objectKey,
      storageProvider: "r2"
    }
  });

  // Keep the Admin review bridge in step for general onboarding docs
  if (user.role === "provider" && !catalogId && !serviceAccessId) {
    try {
      const provider = await ProviderProfile.findOne({ userId: user._id });
      const application = provider
        ? await ProviderApplication.findOne({ providerId: provider._id }).sort({ createdAt: -1 })
        : null;
      if (provider && application && application.status !== "draft") {
        await syncProviderDocuments({
          providerId: provider._id,
          applicationId: application._id,
          userId: user._id
        });
      }
    } catch (err) {
      console.warn("Provider document bridge failed (safe to retry):", err.message);
    }
  }

  return document;
};

module.exports = {
  initiateDocumentUpload,
  completeDocumentUpload,
  proxyDocumentUpload
};
