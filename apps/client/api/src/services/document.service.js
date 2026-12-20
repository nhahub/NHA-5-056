const fs = require("fs");
const crypto = require("node:crypto");
const { resolveDocumentLocalFile } = require("../utils/privateLocalFile");
const path = require("path");
const { UserDocument } = require("../models/UserDocument");
const { DocumentAuditLog } = require("../models/DocumentAuditLog");
const ProviderProfile = require("../models/ProviderProfile");
const r2 = require("./r2.service");
const { R2_CONFIG, buildObjectKey } = require("../config/r2");
const { PATIENT_DOCUMENTS_CONFIG } = require("../config/documentRequirements");
const ProviderDocument = require("../models/ProviderDocument");
const PatientVerification = require("../models/PatientVerification");
const documentRules = require("./documentRules.service");
const { mapDocumentType, syncProviderDocuments } = require("./providerDocument.service");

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
    $or: [{ idDocumentId: { $in: docIds } }, { selfieDocumentId: { $in: docIds } }, { idBackDocumentId: { $in: docIds } }]
  })
    .select("idDocumentId selfieDocumentId idBackDocumentId status rejectionReason createdAt")
    .sort({ createdAt: -1 })
    .lean();
  const seen = new Set();
  const out = [];
  rows.forEach((row) => {
    [row.idDocumentId, row.selfieDocumentId, row.idBackDocumentId].filter(Boolean).forEach((id) => {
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
const getProviderDocumentRules = (userId, session = null) => documentRules.getProviderDocumentRules(userId, session);

/**
 * Get required documents list with current status for user
 */
const getRequiredDocumentsStatus = async (user, session = null) => {
  const scope = query => session ? query.session(session) : query;
  let requiredDefs = [];
  if (user.role === "patient") {
    requiredDefs = [...PATIENT_DOCUMENTS_CONFIG, ...(require('./patientVerificationPolicy').backRequired() ? [{ type: 'national_id_back', label: 'National ID — back', labelAr: 'ظهر بطاقة الرقم القومي', category: 'platform_policy', required: true, allowMultiple: false, allowedMime: ['image/jpeg','image/png','image/webp'], description: 'A clear photo of the back of your national ID.' }] : [])];
  } else if (user.role === "provider") {
    requiredDefs = (await getProviderDocumentRules(user._id, session)).filter(rule => rule.scope !== "service");
  } else {
    const error = new Error("Invalid user role.");
    error.statusCode = 400;
    throw error;
  }

  // Fetch active general onboarding documents (service-specific uploads are scoped separately)
  const uploadedDocs = await scope(UserDocument.find({
    userId: user._id,
    isActiveVersion: true,
    serviceAccessId: null,
    serviceCatalogId: null
  }).sort({ uploadedAt: -1 }));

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
      ? await scope(ProviderDocument.find({ _id: { $in: latestIds } }).select("status rejectionReason")).lean()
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
  { matchedRule, fileMeta, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, status = "pending_review", cleanupPath = null, session = null, missingOnly = false }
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
      const decision = await inSession(ProviderDocument.findById(previousDoc._id).select("status")).lean();
      if (["approved", "accepted"].includes(decision?.status || previousDoc.status)) {
        // An approved document stays as approved, except to renew it: once it expired, or when its type now needs
        // an expiry date it was approved without. The renewal goes to the admin's review like any new version.
        const expiresAt = previousDoc.expiresAt ? new Date(previousDoc.expiresAt).getTime() : null;
        const renewal = (expiresAt !== null && expiresAt <= Date.now()) || (matchedRule.expiryRequired === true && expiresAt === null);
        if (!renewal) throw httpError(400, "Approved documents cannot be replaced.", "DOCUMENT_APPROVED");
      }
    }
  }
  if (missingOnly && (previousDoc || replaceDocumentId || matchedRule.status !== 'missing')) {
    throw httpError(409, "Document slot changed; refresh the checklist.", "DOCUMENT_SLOT_CHANGED");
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
      ...(fileMeta.evidenceSha256 ? { evidenceSha256: fileMeta.evidenceSha256 } : {}),
      ...(fileMeta.captureSessionId ? { captureSessionId: fileMeta.captureSessionId, captureConsentAt: fileMeta.captureConsentAt } : {}),
      ...(fileMeta.identityPreflight ? { identityPreflight: fileMeta.identityPreflight } : {}),
      ...(fileMeta.cardRead ? { cardRead: fileMeta.cardRead } : {}),
      ...(fileMeta.identityCheck ? { identityCheck: fileMeta.identityCheck } : {}),
      ...(fileMeta.documentCheck ? { documentCheck: fileMeta.documentCheck } : {}),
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

    // Uploading a draft is not submitting a verification request. Only the submission
    // workflow can enter pending review; unrelated uploads must not revoke approval.

    return newDoc;
  } catch (dbError) {
    if (cleanupPath && fs.existsSync(cleanupPath)) {
      fs.unlinkSync(cleanupPath);
    }
    throw dbError;
  }
};

/**
 * Retired compatibility export: a browser-writable object must never become review evidence.
 */
const saveRemoteUserDocument = async (
  user,
  { documentType, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, fileMeta }
) => {
  if (serviceAccessId || serviceCatalogId) throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
  if (user.role === "patient") throw httpError(400, "Use secure identity upload.", "SECURE_UPLOAD_REQUIRED");
  throw httpError(410, "Direct evidence upload is retired. Use the secure multipart upload.", "DIRECT_UPLOAD_RETIRED");
};

/**
 * Upload a document or replacement version safely through the legacy multipart endpoint.
 * Supports:
 * 1. Multiple documents of types that have allowMultiple: true (e.g. experience_certificate)
 * 2. Versioned replacement for single-document types, preserving old records, status, and rejection history
 */
const saveUserDocument = async (user, { documentType, file, replaceDocumentId = null }) => {
  if (user.role === "patient") {
    if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    throw httpError(400, "Use secure identity upload.", "SECURE_UPLOAD_REQUIRED");
  }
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
// The patient's birth date and gender read reliably from the ID front fill the profile when it has none yet.
// Never overwrites what the patient entered (a difference is shown to them and stops the submission instead),
// and never while a review is open or after approval.
const fillProfileFromCard = async (userId, cardRead) => {
  const PatientProfile = require("../models/PatientProfile");
  const filled = [];
  const open = { userId, identityStatus: { $nin: ["pending", "verified"] } };
  try {
    if (cardRead.birthDate) {
      const result = await PatientProfile.updateOne({ ...open, $or: [{ dateOfBirth: null }, { dateOfBirth: { $exists: false } }] }, { $set: { dateOfBirth: cardRead.birthDate } });
      if (result.modifiedCount === 1) filled.push("dateOfBirth");
    }
    if (cardRead.gender) {
      const result = await PatientProfile.updateOne({ ...open, $or: [{ gender: null }, { gender: { $exists: false } }, { gender: "" }] }, { $set: { gender: cardRead.gender } });
      if (result.modifiedCount === 1) filled.push("gender");
    }
  } catch (error) {
    console.error("Profile fill from ID card skipped:", error.code || error.name);
  }
  return filled;
};

const saveUserDocumentToR2 = async (
  user,
  { documentType, file, replaceDocumentId = null, serviceAccessId = null, serviceCatalogId = null, status = "pending_review", expiresAt = null, matchedRule: overrideRule = null, beforePersist = null, afterPersist = null, captureSessionId = null, missingOnly = false, advisoryConsent = false }
) => {
  if ((serviceAccessId || serviceCatalogId) && (user.role !== "provider" || !overrideRule || !beforePersist)) {
    throw httpError(400, "Use the service-specific document workflow.", "INVALID_SCOPE");
  }
  const matchedRule = overrideRule
    ? { ...overrideRule, documentType: overrideRule.documentType || overrideRule.type || documentType }
    : await resolveUserDocumentRule(user, documentType);
  // Early advisory batch guard before uploading bytes. Persist repeats the guard;
  // cross-process concurrency remains part of the isolated database acceptance gate.
  if (missingOnly && (matchedRule.status !== 'missing' || replaceDocumentId)) {
    throw httpError(409, "Document slot changed; refresh the checklist.", "DOCUMENT_SLOT_CHANGED");
  }
  // Only the internal capture service supplies this server-owned marker and transaction hooks.
  if (user.role === "patient" && matchedRule.documentType === "profile_photo" && require("./patientCapturePolicy").cameraRequired() && (!require("./patientCapturePolicy").validId(captureSessionId) || !beforePersist || !afterPersist)) {
    throw httpError(400, "Use the secure camera capture session.", "CAMERA_CAPTURE_REQUIRED");
  }
  if (user.role === 'patient' && matchedRule.documentType === 'national_id_front' && !require('./patientVerificationPolicy').validFrontType(file.mimetype)) throw httpError(400, 'The front of the ID must be an accepted image for two-sided verification.', 'INVALID_ID_DOCUMENT');
  if (user.role === 'patient' && matchedRule.documentType === 'national_id_back' && !['image/jpeg','image/png','image/webp'].includes(file.mimetype)) throw httpError(400, 'The back of the ID must be an image.', 'INVALID_ID_BACK');
  // The patient selfie is an image, not a PDF. Check here as well as at submission.
  if (user.role === "patient" && matchedRule.documentType === "profile_photo" && !["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) throw httpError(400, "The selfie must be an image.", "INVALID_SELFIE");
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

  const patientEvidence = user.role === "patient";
  // Automatic checks before anything is stored (verification-ai/gate.js): a file with a clear problem is refused
  // with the reasons; when checks are required and the AI cannot answer, nothing is accepted unchecked.
  const gate = require("../verification-ai/gate");
  let identityPreflight = undefined;
  let cardRead = undefined;
  let identityCheck = undefined;
  let documentCheck = undefined;
  const identityPhoto = !serviceAccessId && !serviceCatalogId && ["national_id_front", "national_id_back"].includes(matchedRule.documentType);
  if (gate.active() && identityPhoto) {
    // Birth date, gender and card expiry read from the card, for the patient to confirm and for staff to compare.
    // The number itself is kept only as last 4 digits + keyed hash.
    ({ identityPreflight, cardRead } = await gate.checkIdPhoto(file, matchedRule.documentType));
  } else if (gate.active() && user.role === "patient" && matchedRule.documentType === "profile_photo") {
    identityCheck = await gate.checkSelfie(user._id, file);
  } else if (gate.active() && user.role === "provider" && !["national_id_front", "national_id_back", "profile_photo"].includes(matchedRule.documentType)) {
    const scopeRules = serviceCatalogId
      ? require("../document-ai/serviceScope").rulesFor(await require("../models/ServiceCatalog").findById(serviceCatalogId).select("requirementsDetail").lean())
      : (await getRequiredDocumentsStatus(user)).filter((rule) => rule.scope === "provider_type");
    const owner = await ProviderProfile.findOne({ userId: user._id }).select("fullName").lean();
    documentCheck = await gate.checkProviderDocument(file, { target: matchedRule, rules: scopeRules, fullName: owner?.fullName || "" });
  }
  const providerIdentityEvidence = user.role === "provider" && !serviceAccessId && !serviceCatalogId && ["national_id_front", "national_id_back"].includes(matchedRule.documentType);
  const advisory = require('../document-ai/advisory');
  const serviceAdvisory = Boolean(serviceCatalogId && matchedRule.scope === 'service' && advisory.serviceEnabled());
  const wantsAdvisory = advisoryConsent === true && advisory.enabled() && user.role === 'provider' && (serviceAdvisory || (!serviceAccessId && !serviceCatalogId && matchedRule.scope === 'provider_type')) && file.size <= 5*1024*1024 && ['image/jpeg','image/png','image/webp','application/pdf'].includes(file.mimetype);
  const advisoryRules = wantsAdvisory && !serviceAdvisory ? await getRequiredDocumentsStatus(user) : [];
  const profile = wantsAdvisory && !serviceAdvisory ? await ProviderProfile.findOne({userId:user._id}).select('fullName').lean() : null;
  const evidenceSha256 = patientEvidence || providerIdentityEvidence || wantsAdvisory ? crypto.createHash("sha256").update(file.buffer).digest("hex") : undefined;
  await r2.putObject({ key, body: file.buffer, contentType: file.mimetype, contentLength: file.size });

  try {
    const generalProvider = user.role === 'provider' && !serviceAccessId && !serviceCatalogId;
    const persist = async session => {
      let application = null;
      if (generalProvider) {
        const provider = await require('./providerEvidenceMutation.service').lockProviderEvidence(user._id,session);
        const Application = require('../models/ProviderApplication');
        application = await Application.findOne({providerId:provider._id}).session(session).lean();
        if (application) {
          const locked = await Application.updateOne({_id:application._id,providerId:provider._id}, {$inc:{reviewRevision:1}}, {session,timestamps:false});
          if (locked.matchedCount !== 1) throw httpError(409,'Registration changed; refresh and retry.','DOCUMENT_CHANGED');
        }
      }
      let liveRule = matchedRule;
      if (generalProvider) {
        const requirements = await getRequiredDocumentsStatus(user,session);
        liveRule = requirements.find(r => r.documentType === matchedRule.documentType);
        if (!liveRule) throw httpError(409,'Document requirements changed; refresh and retry.','DOCUMENT_SLOT_CHANGED');
        if (missingOnly && liveRule.status !== 'missing') throw httpError(409,'Document slot changed; refresh the checklist.','DOCUMENT_SLOT_CHANGED');
      }
      if (beforePersist) await beforePersist(session);
      const saved = await persistUserDocument(user, {
      session, matchedRule: liveRule, missingOnly,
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
        evidenceSha256,
        captureSessionId,
        captureConsentAt: captureSessionId ? new Date() : undefined,
        identityPreflight,
        cardRead,
        identityCheck,
        documentCheck,
        expiresAt: expiry
      }
      });
      if (afterPersist) await afterPersist(saved, session);
      if (application && application.status !== 'draft') {
        await syncProviderDocuments({providerId:application.providerId,applicationId:application._id,userId:user._id},session);
      }
      if (wantsAdvisory) {
        const now = new Date();
        const currentCatalog = serviceAdvisory ? await require('../models/ServiceCatalog').findById(serviceCatalogId).session(session).lean() : null;
        const currentProfile = serviceAdvisory ? await ProviderProfile.findOne({userId:user._id}).select('fullName').session(session).lean() : profile;
        const rules = serviceAdvisory ? require('../document-ai/serviceScope').rulesFor(currentCatalog) : advisoryRules;
        if (currentProfile && advisory.candidatesFor(rules).some(c=>c.key===saved.documentType)) {
          await require('../models/DocumentAdvisory').create([{_id:saved._id,userId:user._id,evidenceSha256,serviceCatalogId:serviceAdvisory?serviceCatalogId:null,serviceAccessId:serviceAdvisory?serviceAccessId:null,ruleHash:advisory.rulesHash(rules),nameHash:advisory.digest(currentProfile.fullName||''),consentAt:now,expiresAt:new Date(now.getTime()+advisory.RETENTION),state:'queued',nextAttemptAt:now}],{session});
        }
      }
      return saved;
    };
    if (patientEvidence) {
      const saved = await require("./patientIdentityMutation.service").withPatientDraft(user._id, persist);
      if (cardRead && matchedRule.documentType === "national_id_front") saved.profileFilled = await fillProfileFromCard(user._id, cardRead);
      return saved;
    }
    return generalProvider || beforePersist || afterPersist || wantsAdvisory ? await require("mongoose").connection.transaction(persist) : await persist(null);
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
  return UserDocument.find({ userId, isActiveVersion: true }).select("-storageKey -evidenceSha256").sort({ uploadedAt: -1 });
};

/**
 * Get all document versions (including superseded records) for audit history
 */
const getUserDocumentHistory = async (userId) => {
  return UserDocument.find({ userId }).select("-storageKey -evidenceSha256").sort({ uploadedAt: -1 });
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

  const file = await resolveDocumentLocalFile(doc);
  return { provider: "local", ...file, fileName: doc.storedFileName || path.basename(file.filePath) };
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

  // The browser uses the first-party authenticated document endpoint, never a public disk URL.
  await resolveDocumentLocalFile(doc);
  return { url: `/api/v1/documents/${doc._id}/download`, expiresIn: null, provider: "local" };
};

/**
 * Delete a document (only allowed if pending_review or rejected, not if approved)
 */
async function retireDraftEvidence(doc, role, session) {
  // Check historical cross-API references before removing metadata. An unavailable DB fails closed.
  if (await require('./evidenceReferences').isReferenced(UserDocument.db.db,{id:doc._id,key:doc.storageKey},{session})) {
    throw httpError(409,'Referenced evidence cannot be deleted. Contact support.','DOCUMENT_IN_REVIEW');
  }
  if (doc.storageKey) await require('../models/EvidenceRetirement').create([{
    _id:doc._id, role, storageProvider:doc.storageProvider || 'local', storageKey:doc.storageKey, retiredAt:new Date()
  }],{session});
}
const deletePatientDraft = async (documentId, userId) => {
  if (!require("../utils/httpError").isObjectId(documentId)) throw httpError(400, "Invalid document ID.", "INVALID_DOCUMENT_ID");
  await require("./patientIdentityMutation.service").withPatientDraft(userId, async session => {
    const doc = await UserDocument.findOne({ _id: documentId, userId, serviceAccessId: null, serviceCatalogId: null }).session(session);
    if (!doc) throw httpError(404, "Document not found or access denied.", "NOT_FOUND");
    if (["approved", "accepted"].includes(doc.status) || await PatientVerification.exists({
      $or: [{ idDocumentId: doc._id }, { selfieDocumentId: doc._id }, { idBackDocumentId: doc._id }]
    }).session(session)) throw httpError(409, "Submitted identity documents cannot be deleted.", "DOCUMENT_IN_REVIEW");
    await retireDraftEvidence(doc,'patient',session);
    // Do not restore superseded evidence: the next upload must be explicitly selected by the patient.
    const result = await UserDocument.deleteOne({ _id: doc._id, userId }, { session });
    if (result.deletedCount !== 1) throw httpError(409, "Document changed. Refresh and try again.", "DOCUMENT_CHANGED");
    return { storageProvider: doc.storageProvider, storageKey: doc.storageKey, evidenceSha256: doc.evidenceSha256 };
  });
  // The metadata removal and private retirement record commit together. Bytes remain
  // until a separately approved retention/reconciliation procedure; no cross-store race.
  return true;
};

const deleteUserDocument = async (documentId, userId, role) => {
  if (role === "patient") return deletePatientDraft(documentId, userId);
  if (role !== 'provider') throw httpError(403,'Provider access required.','FORBIDDEN');
  const {lockProviderEvidence,transaction} = require('./providerEvidenceMutation.service');
  await transaction(async session => {
    const provider = await lockProviderEvidence(userId,session);
    const Application = require('../models/ProviderApplication');
    const application = await Application.findOne({providerId:provider._id}).session(session).lean();
    if (application) {
      const locked = await Application.updateOne({_id:application._id,providerId:provider._id},{$inc:{reviewRevision:1}},{session,timestamps:false});
      if (locked.matchedCount !== 1) throw httpError(409,'Registration changed; refresh and retry.','DOCUMENT_CHANGED');
    }
    const doc = await UserDocument.findOne({_id:documentId,userId}).session(session);
    if (!doc) throw httpError(404,'Document not found or access denied.','NOT_FOUND');
    if (doc.serviceAccessId || doc.serviceCatalogId) throw httpError(400,'Use the service application document workflow.','DOCUMENT_IN_REVIEW');
    const shared = await ProviderDocument.exists({_id:doc._id}).session(session);
    // Submitted and approved evidence must remain available to the reviewer and audit trail.
    if (shared || ['approved','accepted'].includes(doc.status) || (application && !['draft','rejected'].includes(application.status))) throw httpError(409,'Submitted documents cannot be deleted; replace them when permitted.','DOCUMENT_IN_REVIEW');
    if (await PatientVerification.exists({patientUserId:userId,$or:[{idDocumentId:doc._id},{selfieDocumentId:doc._id},{idBackDocumentId:doc._id}]}).session(session)) throw httpError(409,'Submitted identity documents cannot be deleted.','DOCUMENT_IN_REVIEW');
    if (await require('../models/ProviderIdentityCheck').exists({userId,$or:[{idDocumentId:doc._id},{idBackDocumentId:doc._id}]}).session(session)) throw httpError(409,'Submitted identity documents cannot be deleted.','DOCUMENT_IN_REVIEW');
    await retireDraftEvidence(doc,'provider',session);
    if (doc.previousDocumentId && doc.isActiveVersion) {
      const previous = await UserDocument.findOne({_id:doc.previousDocumentId,userId,documentType:doc.documentType,serviceAccessId:null,serviceCatalogId:null,isActiveVersion:false}).session(session);
      if (previous && !await ProviderDocument.exists({$or:[{_id:previous._id},{userDocumentId:previous._id}]}).session(session)) {
        await UserDocument.updateOne({_id:previous._id,userId,isActiveVersion:false},{$set:{isActiveVersion:true}},{session});
      }
    }
    await require('../models/DocumentAdvisory').deleteOne({_id:doc._id,userId},{session});
    const result = await UserDocument.deleteOne({_id:doc._id,userId},{session});
    if (result.deletedCount !== 1) throw httpError(409,'Document changed; refresh and retry.','DOCUMENT_CHANGED');
    return {storageProvider:doc.storageProvider,storageKey:doc.storageKey};
  });
  // Retired draft bytes are not physically deleted during a user request.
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
