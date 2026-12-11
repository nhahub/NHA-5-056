const fs = require("fs");
const { localFileUrl } = require("../utils/localFileUrl");
const path = require("path");
const { UserDocument } = require("../models/UserDocument");
const { DocumentAuditLog } = require("../models/DocumentAuditLog");
const ProviderProfile = require("../models/ProviderProfile");
const PatientProfile = require("../models/PatientProfile");
const r2 = require("./r2.service");
const { R2_CONFIG, buildObjectKey } = require("../config/r2");
const { PATIENT_DOCUMENTS_CONFIG } = require("../config/documentRequirements");
const ProviderDocument = require("../models/ProviderDocument");
const PatientVerification = require("../models/PatientVerification");
const documentRules = require("./documentRules.service");
const { mapDocumentType } = require("./providerDocument.service");

// A rule whose key IS a v2 document type (a provider type that only has requiredDocumentTypes) is met by any upload
// of that type, whatever its own key, exactly as the admin's checklist counts it
const V2_TYPES = new Set(["national_id", "degree", "internship", "license", "syndicate_card", "bls", "experience", "certificate", "other"]);

// A patient's two photos are decided by the admin on the identity submission that uses them (patientverifications):
// that decision is what the patient sees on each photo
const PATIENT_DECISION = { verified: "approved", rejected: "rejected", pending: "pending" };
const patientDecisions = async (userId, docIds) => {
  if (!docIds.length) return [];
  const rows = await PatientVerification.find({
    patientUserId: userId,
    $or: [{ idDocumentId: { $in: docIds } }, { selfieDocumentId: { $in: docIds } }]
  })
    .select("idDocumentId selfieDocumentId status rejectionReason createdAt")
    .sort({ createdAt: -1 })
    .lean();
  const seen = new Set();
  const out = [];
  rows.forEach((row) => {
    [row.idDocumentId, row.selfieDocumentId].filter(Boolean).forEach((id) => {
      const key = String(id);
      if (seen.has(key)) return; // the newest submission that used this photo decides it
      seen.add(key);
      out.push({ _id: id, status: PATIENT_DECISION[row.status] || "pending", rejectionReason: row.rejectionReason || null });
    });
  });
  return out;
};
const { httpError } = require("../utils/httpError");

/**
 * Resolve provider document rules based on profession
 */
// v3: built from the provider type (and its services) the admin configured: services/documentRules.service.js
const getProviderDocumentRules = (userId) => documentRules.getProviderDocumentRules(userId);

/**
 * Get required documents list with current status for user
 */
const getRequiredDocumentsStatus = async (user) => {
  let requiredDefs = [];
  if (user.role === "patient") {
    requiredDefs = PATIENT_DOCUMENTS_CONFIG;
  } else if (user.role === "provider") {
    requiredDefs = (await getProviderDocumentRules(user._id)).filter(rule => rule.scope !== "service");
  } else {
    const error = new Error("Invalid user role.");
    error.statusCode = 400;
    throw error;
  }

  // Fetch active general onboarding documents (service-specific uploads are scoped separately)
  const uploadedDocs = await UserDocument.find({
    userId: user._id,
    isActiveVersion: true,
    serviceAccessId: null,
    serviceCatalogId: null
  }).sort({ uploadedAt: -1 });

  const uploadedMap = new Map();
  // Group documents by documentType (or legacyType)
  uploadedDocs.forEach((doc) => {
    if (!uploadedMap.has(doc.documentType)) {
      uploadedMap.set(doc.documentType, []);
    }
    uploadedMap.get(doc.documentType).push(doc);
  });

  // v3: the admin decides each document on the shared providerdocuments row (same _id as the uploaded version):
  // its decision is what the provider must see (approved / rejected with the reason). A patient's photos are decided
  // on their identity submission.
  const latestIds = uploadedDocs.map((doc) => doc._id);
  const decisions = !latestIds.length
    ? []
    : user.role === "provider"
      ? await ProviderDocument.find({ _id: { $in: latestIds } }).select("status rejectionReason").lean()
      : await patientDecisions(user._id, latestIds);
  const decisionOf = new Map(decisions.map((d) => [String(d._id), d]));
  const statusOf = (doc) => {
    const status = decisionOf.get(String(doc._id))?.status || doc.status;
    if (["approved", "accepted"].includes(status)) return "approved";
    if (["rejected", "replacement_required"].includes(status)) return "rejected";
    if (["pending", "pending_review", "resubmitted_pending_review"].includes(status)) return "pending_review";
    return status;
  };
  const reasonOf = (doc) => decisionOf.get(String(doc._id))?.rejectionReason || doc.rejectionReason || null;

  return requiredDefs.map((def) => {
    // Check match for specific type or legacyType
    let docs = uploadedMap.get(def.type) || [];
    if (docs.length === 0 && def.legacyType) {
      docs = uploadedMap.get(def.legacyType) || [];
    }
    if (docs.length === 0 && user.role === "provider" && V2_TYPES.has(def.type)) {
      docs = uploadedDocs.filter((doc) => mapDocumentType(doc.documentType) === def.type);
    }

    const latestDoc = docs.length > 0 ? docs[0] : null;

    return {
      documentType: def.type,
      legacyType: def.legacyType || null,
      label: def.label,
      category: def.category, // legal_mandatory or platform_policy
      authority: def.authority || null,
      required: def.required,
      allowMultiple: def.allowMultiple || false,
      description: def.description,
      isUploaded: docs.length > 0,
      uploadCount: docs.length,
      status: docs.some((d) => statusOf(d) === "rejected") ? "rejected" : docs.some((d) => statusOf(d) === "pending_review") ? "pending_review" : latestDoc ? statusOf(latestDoc) : "missing",
      documentId: latestDoc ? latestDoc._id : null,
      uploadedAt: latestDoc ? latestDoc.uploadedAt : null,
      rejectionReason: latestDoc ? reasonOf(latestDoc) : null,
      expiresAt: latestDoc ? latestDoc.expiresAt || null : null,
      canDelete: latestDoc ? !decisionOf.has(String(latestDoc._id)) && statusOf(latestDoc) !== "approved" : false,
      labelAr: def.labelAr || def.label,
      acceptedFormats: def.acceptedFormats || null,
      maxSizeMb: def.maxSizeMb || null,
      expiryRequired: def.expiryRequired === true,
      scope: def.scope || "provider_type",
      serviceIds: def.serviceIds || [],
      requiredForService: def.requiredForService === true,
      documents: docs.map((d) => ({
        id: d._id,
        originalFileName: d.originalFileName,
        status: statusOf(d),
        rejectionReason: reasonOf(d),
        canDelete: !decisionOf.has(String(d._id)) && statusOf(d) !== "approved",
        expiresAt: d.expiresAt || null,
        version: d.version,
        uploadedAt: d.uploadedAt
      }))
    };
  });
};

/**
 * Resolve the rule (allowed types, multi-file flag) for a document type on a given user, or throw a
 * 400 when the type is not valid for the user's role/profession.
 */
const resolveUserDocumentRule = async (user, documentType) => {
  const requiredList = await getRequiredDocumentsStatus(user);
  const matchedRule = requiredList.find(
    (r) => r.documentType === documentType || (r.legacyType && r.legacyType === documentType)
  );

  if (!matchedRule) {
    const error = new Error(`Document type '${documentType}' is not valid for role '${user.role}'.`);
    error.statusCode = 400;
    throw error;
  }

  return matchedRule;
};

/**
 * Persist one document version for a user. Shared by BOTH the legacy multipart upload (temporary file on
 * disk) and the R2 direct upload (bytes already in object storage), so the versioning, audit history and
 * status rules behave identically whichever storage holds the bytes.
 * `fileMeta`: { originalFileName, storedFileName, mimeType, fileSize, storageKey, storageProvider, fileUrl? }
 */
const persistUserDocument = async (
  user,
  { matchedRule, fileMeta, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, status = "pending_review", cleanupPath = null, session = null }
) => {
  const targetDocType = matchedRule.documentType;
  if (user.role === "provider" && !serviceAccessId && !serviceCatalogId) {
    if (matchedRule.scope === "service") throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
    const problem = documentRules.fileProblem(matchedRule, { originalname: fileMeta.originalFileName, size: fileMeta.fileSize });
    if (problem) throw httpError(400, problem, "FILE_NOT_ACCEPTED");
    const expiry = fileMeta.expiresAt && new Date(fileMeta.expiresAt).getTime();
    if (matchedRule.expiryRequired && !expiry) throw httpError(400, "This document needs its expiry date.", "EXPIRY_REQUIRED");
    if (fileMeta.expiresAt && (!Number.isFinite(expiry) || expiry <= Date.now())) throw httpError(400, "This document is already expired.", "DOCUMENT_EXPIRED");
  }
  const allowMultiple = matchedRule.allowMultiple && !serviceAccessId && !serviceCatalogId;

  const inSession = query => session ? query.session(session) : query;
  let previousDoc = null;
  let newVersion = 1;

  // If client specified an existing document to replace
  if (replaceDocumentId) {
    previousDoc = await inSession(UserDocument.findOne({
      _id: replaceDocumentId,
      userId: user._id,
      isActiveVersion: true, serviceAccessId: serviceAccessId || null, serviceCatalogId: serviceCatalogId || null, documentType: { $in: [targetDocType, matchedRule.legacyType].filter(Boolean) }
    }));
    if (!previousDoc) throw httpError(404, "Document not found or access denied.", "NOT_FOUND");
  } else if (!allowMultiple) {
    // Scope version lookup strictly to general onboarding vs the specific service catalog / application
    previousDoc = await inSession(UserDocument.findOne({
      userId: user._id,
      serviceAccessId: serviceAccessId || null,
      serviceCatalogId: serviceCatalogId || null,
      documentType: { $in: [targetDocType, matchedRule.legacyType].filter(Boolean) },
      isActiveVersion: true
    }).sort({ version: -1 }));
  }

  if (user.role === "provider" && !serviceAccessId && !serviceCatalogId) {
    if (matchedRule.scope === "service") throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
    if (previousDoc) {
      const decision = await ProviderDocument.findById(previousDoc._id).select("status").lean();
      if (["approved", "accepted"].includes(decision?.status || previousDoc.status)) {
        // An approved document stays as approved, except to renew it: once it expired, or when its type now needs
        // an expiry date it was approved without. The renewal goes to the admin's review like any new version.
        const expiresAt = previousDoc.expiresAt ? new Date(previousDoc.expiresAt).getTime() : null;
        const renewal = (expiresAt !== null && expiresAt <= Date.now()) || (matchedRule.expiryRequired === true && expiresAt === null);
        if (!renewal) throw httpError(400, "Approved documents cannot be replaced.", "DOCUMENT_APPROVED");
      }
    }
  }
  if (previousDoc) {
    newVersion = (previousDoc.version || 1) + 1;
  }

  try {
    // 1. Create brand-new document record
    const values = {
      userId: user._id,
      serviceAccessId: serviceAccessId || null,
      serviceCatalogId: serviceCatalogId || null,
      documentType: targetDocType,
      originalFileName: fileMeta.originalFileName,
      storedFileName: fileMeta.storedFileName,
      mimeType: fileMeta.mimeType,
      fileSize: fileMeta.fileSize,
      storageKey: fileMeta.storageKey,
      storageProvider: fileMeta.storageProvider || "local",
      fileUrl: fileMeta.fileUrl || null,
      expiresAt: fileMeta.expiresAt || null,
      status,
      rejectionReason: null,
      isActiveVersion: true,
      version: newVersion,
      previousDocumentId: previousDoc ? previousDoc._id : null,
      uploadedAt: new Date()
    };
    const newDoc = session ? (await UserDocument.create([values], { session }))[0] : await UserDocument.create(values);

    const audit = values => session ? DocumentAuditLog.create([values], { session }) : DocumentAuditLog.create(values);
    // 2. If replacing a previous document, mark the previous record as superseded (isActiveVersion: false)
    // NOTE: The previous database record and its file on disk are PRESERVED for audit history!
    if (previousDoc) {
      previousDoc.isActiveVersion = false;
      await previousDoc.save(session ? { session } : undefined);

      // Audit log replacement
      await audit({
        targetType: "document",
        targetId: newDoc._id,
        userId: user._id,
        action: "document_replaced",
        previousStatus: previousDoc.status,
        newStatus: status,
        actorType: "user",
        actorId: user._id.toString(),
        reason: `Replaced document version ${previousDoc.version} with version ${newVersion}.`,
        metadata: {
          previousDocumentId: previousDoc._id,
          previousFileName: previousDoc.originalFileName,
          newFileName: newDoc.originalFileName,
          serviceAccessId: serviceAccessId || null,
          serviceCatalogId: serviceCatalogId || null
        }
      });
    } else {
      // Audit log new upload
      await audit({
        targetType: "document",
        targetId: newDoc._id,
        userId: user._id,
        action: "document_uploaded",
        previousStatus: null,
        newStatus: status,
        actorType: "user",
        actorId: user._id.toString(),
        metadata: {
          documentType: targetDocType,
          fileName: newDoc.originalFileName,
          version: newVersion,
          serviceAccessId: serviceAccessId || null,
          serviceCatalogId: serviceCatalogId || null
        }
      });
    }

    // Update patient identityStatus or provider sync if relevant
    if (user.role === "patient") {
      await PatientProfile.findOneAndUpdate(
        { userId: user._id },
        { $set: { identityStatus: "pending" } }
      );
    }

    return newDoc;
  } catch (dbError) {
    if (cleanupPath && fs.existsSync(cleanupPath)) {
      fs.unlinkSync(cleanupPath);
    }
    throw dbError;
  }
};

/**
 * Save a document whose bytes were uploaded straight to object storage (R2) by the browser. No temporary
 * local file exists, so there is nothing to clean up on failure.
 */
const saveRemoteUserDocument = async (
  user,
  { documentType, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, fileMeta }
) => {
  if (serviceAccessId || serviceCatalogId) throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
  const matchedRule = await resolveUserDocumentRule(user, documentType);
  return persistUserDocument(user, { matchedRule, replaceDocumentId, serviceAccessId, serviceCatalogId, fileMeta });
};

/**
 * Upload a document or replacement version safely through the legacy multipart endpoint.
 * Supports:
 * 1. Multiple documents of types that have allowMultiple: true (e.g. experience_certificate)
 * 2. Versioned replacement for single-document types, preserving old records, status, and rejection history
 */
const saveUserDocument = async (user, { documentType, file, replaceDocumentId = null }) => {
  let matchedRule;
  try {
    matchedRule = await resolveUserDocumentRule(user, documentType);
  } catch (err) {
    if (file && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    throw err;
  }

  return persistUserDocument(user, {
    matchedRule,
    replaceDocumentId,
    cleanupPath: file.path,
    fileMeta: {
      originalFileName: file.originalname,
      storedFileName: file.filename,
      mimeType: file.mimetype,
      fileSize: file.size,
      storageKey: file.path,
      storageProvider: "local"
    }
  });
};

/**
 * Multipart upload stored in Cloudflare R2 (never on this server's disk). The file arrives in memory
 * (memoryUpload.middleware.js, already size/type/signature checked), is written to R2 under a
 * server-generated key, and only then recorded in MongoDB. If the database write fails, the object is removed.
 */
const saveUserDocumentToR2 = async (
  user,
  { documentType, file, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, status = "pending_review", expiresAt = null, matchedRule: overrideRule = null, beforePersist = null, afterPersist = null }
) => {
  if ((serviceAccessId || serviceCatalogId) && (user.role !== "provider" || !overrideRule || !beforePersist)) {
    throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
  }
  const matchedRule = overrideRule
    ? { ...overrideRule, documentType: overrideRule.documentType || overrideRule.type || documentType }
    : await resolveUserDocumentRule(user, documentType);
  // v3: each requirement has its own formats, size limit and expiry rule (set by the admin)
  const problem = documentRules.fileProblem(matchedRule, file);
  if (problem) throw httpError(400, problem, "FILE_NOT_ACCEPTED");
  let expiry = null;
  if (expiresAt) {
    expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime())) throw httpError(400, "expiresAt must be a date (YYYY-MM-DD).", "VALIDATION_ERROR");
    if (expiry.getTime() < Date.now()) throw httpError(400, "This document is already expired.", "DOCUMENT_EXPIRED");
  }
  if (matchedRule.expiryRequired && !expiry) {
    throw httpError(400, "This document needs its expiry date.", "EXPIRY_REQUIRED");
  }
  const key = buildObjectKey({
    scope: user.role === "provider" ? "providers" : "patients",
    ownerId: user._id,
    documentType: matchedRule.documentType,
    mimeType: file.mimetype
  });

  await r2.putObject({ key, body: file.buffer, contentType: file.mimetype, contentLength: file.size });

  try {
    const persist = async session => {
      if (beforePersist) await beforePersist(session);
      const saved = await persistUserDocument(user, {
      session, matchedRule,
      replaceDocumentId,
      serviceAccessId,
      serviceCatalogId,
      status,
      fileMeta: {
        originalFileName: file.originalname,
        storedFileName: key.split("/").pop(),
        mimeType: file.mimetype,
        fileSize: file.size,
        storageKey: key,
        storageProvider: "r2",
        expiresAt: expiry
      }
      });
      if (afterPersist) await afterPersist(saved, session);
      return saved;
    };
    return beforePersist || afterPersist ? await require("mongoose").connection.transaction(persist) : await persist(null);
  } catch (error) {
    // An ambiguous commit may already reference this object. Retain it for reconciliation.
    if (!error.hasErrorLabel?.("UnknownTransactionCommitResult")) await r2.deleteObject(key).catch(() => {});
    throw error;
  }
};

/**
 * Get all active uploaded documents for user
 */
const getUserDocuments = async (userId) => {
  return UserDocument.find({ userId, isActiveVersion: true }).select("-storageKey").sort({ uploadedAt: -1 });
};

/**
 * Get all document versions (including superseded records) for audit history
 */
const getUserDocumentHistory = async (userId) => {
  return UserDocument.find({ userId }).select("-storageKey").sort({ uploadedAt: -1 });
};

/**
 * Get single document metadata by ID with ownership check
 */
const getDocumentById = async (documentId, userId) => {
  const doc = await UserDocument.findOne({ _id: documentId, userId });
  if (!doc) {
    const error = new Error("Document not found or access denied.");
    error.statusCode = 404;
    throw error;
  }
  return doc;
};

/**
 * Get document stream/file for private authenticated download.
 * - local documents: the path on disk is returned (the controller streams it).
 * - R2 documents: a temporary presigned GET URL is generated; the controller redirects to it. The URL is
 *   never stored and never logged.
 */
const getDocumentFileForDownload = async (documentId, userId) => {
  const doc = await UserDocument.findOne({ _id: documentId, userId });
  if (!doc) {
    const error = new Error("Document not found or access denied.");
    error.statusCode = 404;
    throw error;
  }

  if (doc.storageProvider === "r2") {
    return {
      provider: "r2",
      url: await r2.createDownloadUrl({
        key: doc.storageKey,
        fileName: doc.originalFileName,
        contentType: doc.mimeType
      }),
      mimeType: doc.mimeType,
      fileName: doc.originalFileName
    };
  }

  const resolvedPath = path.resolve(doc.storageKey);
  if (!fs.existsSync(resolvedPath)) {
    const error = new Error("Document file is missing from storage.");
    error.statusCode = 404;
    throw error;
  }

  return {
    provider: "local",
    filePath: resolvedPath,
    mimeType: doc.mimeType,
    fileName: doc.originalFileName
  };
};

/**
 * Return a temporary download URL for an owned document without transferring the bytes through the
 * backend (used by the client app to open/view its own files).
 */
const getDocumentDownloadUrl = async (documentId, userId) => {
  const doc = await UserDocument.findOne({ _id: documentId, userId });
  if (!doc) {
    const error = new Error("Document not found or access denied.");
    error.statusCode = 404;
    throw error;
  }

  if (doc.storageProvider === "r2") {
    return {
      url: await r2.createDownloadUrl({
        key: doc.storageKey,
        fileName: doc.originalFileName,
        contentType: doc.mimeType
      }),
      expiresIn: R2_CONFIG.downloadExpiresSeconds,
      provider: "r2"
    };
  }

  // Legacy local file, served by the static /uploads route (<userId>/<file>). Absolute URL so the app can open it.
  return { url: localFileUrl(doc), expiresIn: null, provider: "local" };
};

/**
 * Delete a document (only allowed if pending_review or rejected, not if approved)
 */
const deleteUserDocument = async (documentId, userId) => {
  const doc = await UserDocument.findOne({ _id: documentId, userId });
  if (!doc) {
    const error = new Error("Document not found or access denied.");
    error.statusCode = 404;
    throw error;
  }

  if (doc.serviceAccessId || doc.serviceCatalogId) throw httpError(400, "Use the service application document workflow.", "DOCUMENT_IN_REVIEW");
  const shared = !doc.serviceAccessId && !doc.serviceCatalogId ? await ProviderDocument.findById(doc._id).select("status").lean() : null;
  // Once a document is in Admin's review queue, preserve its bytes and audit trail; use versioned replacement.
  if (shared) throw httpError(400, "Submitted documents cannot be deleted; replace them when permitted.", "DOCUMENT_IN_REVIEW");
  if (doc.status === "approved") {
    const error = new Error("Approved documents cannot be deleted.");
    error.statusCode = 400;
    throw error;
  }

  // Remove the stored bytes. The local path is only removed on disk; an R2 object is deleted with the
  // Client backend's Read & Write credentials. Deletion is internal only, never a public API of its own.
  if (doc.storageProvider === "r2") {
    try {
      await r2.deleteObject(doc.storageKey);
    } catch (err) {
      console.warn("Could not delete R2 object:", err.name || err.message);
    }
  } else if (doc.storageKey && fs.existsSync(doc.storageKey)) {
    try {
      fs.unlinkSync(doc.storageKey);
    } catch (err) {
      console.warn("Could not delete file:", err.message);
    }
  }

  // If this was an active document replacing a previous one, restore previous active flag if appropriate
  if (doc.previousDocumentId) {
    await UserDocument.updateOne(
      { _id: doc.previousDocumentId },
      { $set: { isActiveVersion: true } }
    );
  }

  await UserDocument.deleteOne({ _id: documentId });

  return true;
};

module.exports = {
  getRequiredDocumentsStatus,
  getProviderDocumentRules,
  resolveUserDocumentRule,
  persistUserDocument,
  saveUserDocument,
  saveRemoteUserDocument,
  saveUserDocumentToR2,
  getUserDocuments,
  getUserDocumentHistory,
  getDocumentById,
  getDocumentFileForDownload,
  getDocumentDownloadUrl,
  deleteUserDocument
};
