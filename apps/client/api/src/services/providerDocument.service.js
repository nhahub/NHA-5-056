// Bridges the Client's own `User_Documents` uploads into the SHARED `providerdocuments` collection so the
// Admin API can review them (SCHEMA.md 4.7). The Client keeps `User_Documents` and its whole upload/
// versioning flow unchanged - this only ADDS one shared row per active document at application submission.
//
// Guarantees:
//   * Idempotent: the shared row's `_id` is the source `User_Documents` `_id`, so re-running the bridge
//     updates nothing and creates nothing (a retry can never duplicate a document).
//   * Ownership / references preserved: `providerId` and `applicationId` come from the real records.
//   * Version history preserved: only the ACTIVE version of each document is bridged; because the row keeps
//     the version's `_id`, uploading a replacement later produces a new row while the old one stays behind.
//   * Shared writes and the parent review revision are committed together; a failed bridge rolls back.

const ProviderDocument = require("../models/ProviderDocument");
const { UserDocument } = require("../models/UserDocument");
const { localFileUrl } = require("../utils/localFileUrl");

// Client document type -> shared DOCUMENT_TYPES (SCHEMA.md section 3). Types not listed here (the
// patient-only `profile_photo`, `proof_of_address`, ...) are intentionally skipped.
const CLIENT_DOCUMENT_TYPE_TO_SHARED = {
  // Nurse
  nursing_graduation_certificate: "degree",
  nursing_practice_license: "license",
  nursing_syndicate_card: "syndicate_card",
  nursing_internship_certificate: "internship",
  // Physical Therapist
  pt_graduation_certificate: "degree",
  pt_practice_license: "license",
  pt_syndicate_card: "syndicate_card",
  pt_internship_certificate: "internship",
  postgraduate_specialization_certificate: "certificate",
  // Shared
  bls_certificate: "bls",
  national_id_front: "national_id",
  national_id_back: "national_id",
  experience_certificate: "experience",
  additional_training_certificate: "certificate",
  // Legacy aliases the Client still accepts
  graduation_certificate: "degree",
  professional_license: "license",
  syndicate_card: "syndicate_card",
  internship_certificate: "internship"
};

// Client document status -> shared DOCUMENT_STATUSES (SCHEMA.md section 3).
const CLIENT_STATUS_TO_SHARED = {
  pending_review: "pending",
  approved: "approved",
  rejected: "rejected"
};

// v3: a key defined by the admin (provider type / service requirement) has no v2 type: it is bridged as it is
const V3_KEY = /^[a-z0-9][a-z0-9_]{1,59}$/;
const PATIENT_ONLY = new Set(["profile_photo", "proof_of_address"]);
const mapDocumentType = (clientType) =>
  CLIENT_DOCUMENT_TYPE_TO_SHARED[clientType] || (V3_KEY.test(clientType) && !PATIENT_ONLY.has(clientType) ? clientType : null);

// The value stored in the shared `fileUrl` is OPAQUE (SCHEMA.md 4.7: "opaque, never logged"). It is not a
// permanent public URL: private documents must never be exposed that way.
//   * R2 documents: the opaque object key. The Admin API turns it into a short-lived presigned GET URL.
//   * Local documents: an absolute URL under the Client's protected /uploads route (legacy transition path).
//   * Local files live in <uploads>/<userId>/<file>, so the URL includes the user folder (see utils/localFileUrl).
const buildFileUrl = (doc) => {
  if (doc.storageProvider === "r2" && doc.storageKey) return doc.storageKey;
  if (doc.fileUrl && /^https?:\/\//i.test(doc.fileUrl)) return doc.fileUrl;
  return localFileUrl(doc);
};

// A local file's address starts with the server's public address (CLIENT_PUBLIC_URL), which can differ between
// machines and over time. The same /uploads/<user>/<file> path on another address is the same evidence, not a change.
const localUploadPath = (ref) => {
  const match = /^https?:\/\/[^/]+(\/uploads\/[^?#]+)$/i.exec(String(ref || ""));
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
};
const sameFileRef = (a, b) => a === b || (localUploadPath(a) !== null && localUploadPath(a) === localUploadPath(b));

/**
 * Idempotently write the provider's active uploaded documents into the shared `providerdocuments`
 * collection. Safe to retry. A transaction aborts on evidence inconsistency.
 * @returns {Promise<{created:number, skipped:number, failed:Array<{documentId:string, reason:string}>}>}
 */
const bridgeInTransaction = async ({ providerId, applicationId, userId }, session) => {
  const result = { created: 0, skipped: 0, failed: [] };

  if (!providerId || !applicationId || !userId) {
    result.failed.push({ documentId: null, reason: "providerId, applicationId and userId are required" });
    return result;
  }

  // Only the ACTIVE version of general onboarding documents (not service-application-scoped uploads).
  const docs = await UserDocument.find({
    userId,
    isActiveVersion: true,
    serviceAccessId: null,
    serviceCatalogId: null
  }).session(session);

  const allowedRules = await require("./documentRules.service").getProviderDocumentRules(userId,session);
  const allowed = new Set(allowedRules.filter((rule) => rule.scope !== "service").flatMap((rule) => [rule.type, rule.legacyType]).filter(Boolean));
  const existing = await ProviderDocument.find({ applicationId, providerId, serviceAccessId: null }).session(session).lean();
  const byId = new Map(existing.map(row => [String(row._id), row]));
  const activeIds = new Set(docs.map(doc => String(doc._id)));
  const Application = require('../models/ProviderApplication');
  let locked = false;
  const lock = async () => {
    if (locked) return;
    const parent = await Application.updateOne({ _id: applicationId, providerId }, { $inc: { reviewRevision: 1 } }, { session, timestamps: false });
    if (parent.matchedCount !== 1) throw new Error('Registration application changed');
    locked = true;
  };
  for (const doc of docs) {
    if (!allowed.has(doc.documentType)) { result.skipped += 1; continue; }
    const sharedType = mapDocumentType(doc.documentType) || (V3_KEY.test(doc.documentType) ? doc.documentType : null);
    if (!sharedType) {
      result.failed.push({ documentId: String(doc._id), reason: "configured document type cannot be bridged" });
      continue;
    }

    const fileUrl = buildFileUrl(doc);
    if (!fileUrl) {
      result.failed.push({ documentId: String(doc._id), reason: "no file reference (fileUrl/storedFileName missing)" });
      continue;
    }

    const status = CLIENT_STATUS_TO_SHARED[doc.status] || "pending";

    // A version is immutable once bridged. Historical discrepancies need explicit reconciliation.
    const fileRef = { isActiveVersion: true, fileUrl, fileName: doc.originalFileName, requirementKey: doc.documentType, expiresAt: doc.expiresAt || null };
    const insert = {
      version: doc.version || 1,
      previousDocumentId: doc.previousDocumentId || null,
      userDocumentId: doc._id,
      applicationId,
      providerId,
      documentType: sharedType,
      status
    };

    // SCHEMA.md 4.7: rejectionReason is required (5-500 chars) when rejected and forbidden otherwise.
    if (status === "rejected") {
      const reason = (doc.rejectionReason || "").trim();
      if (reason.length < 5 || reason.length > 500) {
        result.failed.push({ documentId: String(doc._id), reason: "rejected document has no valid rejectionReason (5-500 chars)" });
        continue;
      }
      insert.rejectionReason = reason;
    }

    const old = byId.get(String(doc._id));
    if (old) {
      if (old.userDocumentId && String(old.userDocumentId)!==String(doc._id)) throw new Error('Registration evidence ownership mismatch');
      if (old.isActiveVersion === false) throw new Error('Superseded evidence cannot be reactivated by the bridge');
      const sameExpiry = String(old.expiresAt ? new Date(old.expiresAt).getTime() : '') === String(fileRef.expiresAt ? new Date(fileRef.expiresAt).getTime() : '');
      const changed = !sameFileRef(old.fileUrl, fileUrl) || old.fileName !== fileRef.fileName || old.requirementKey !== fileRef.requirementKey || !sameExpiry;
      if (changed) throw new Error('Bridged document requires explicit evidence reconciliation');
      result.skipped += 1;
    } else {
      await lock();
      await ProviderDocument.create([{ _id: doc._id, ...insert, ...fileRef }], { session });
      result.created += 1;
    }
  }
  // Walk all previously bridged source versions, not just the immediate predecessor. Older versions
  // can otherwise remain active when several replacements happen before a retry.
  for (const old of existing) {
    if (old.isActiveVersion === false || !old.userDocumentId || activeIds.has(String(old.userDocumentId))) continue;
    const source = await UserDocument.findOne({ _id: old.userDocumentId, userId, serviceAccessId: null, serviceCatalogId: null }).session(session).lean();
    if (!source) throw new Error('Shared evidence has no source; reconcile before review');
    if (source.isActiveVersion !== false) continue;
    await lock();
    const inactive = await ProviderDocument.updateOne({ _id: old._id, providerId, applicationId, serviceAccessId: null, isActiveVersion: { $ne: false } }, { $set: { isActiveVersion: false } }, { session });
    if (inactive.matchedCount!==1) throw new Error('Registration evidence changed');
  }
  if (result.failed.length) throw new Error('Registration evidence reconciliation required');
  const parent = await Application.findOne({_id:applicationId,providerId}).select('reviewRevision').session(session).lean();
  if (!parent) throw new Error('Registration application changed');
  result.reviewRevision = parent.reviewRevision || 0;
  return result;
};

// The optional session lets an upload version and the shared review row commit atomically.
const syncProviderDocuments = async (args, session = null) => {
  if (session) return bridgeInTransaction(args, session);
  try {
    return await require('mongoose').connection.transaction(s => bridgeInTransaction(args, s));
  } catch (error) {
    if (error.hasErrorLabel?.('UnknownTransactionCommitResult')) throw error;
    return { created: 0, skipped: 0, failed: [{ documentId: null, reason: 'Registration evidence reconciliation required' }] };
  }
};

/**
 * After an upload/replacement: refresh the shared copy the Admin reviews, if the provider already applied.
 * Best effort: never fails the upload (the bridge also runs again on every status check).
 */
const syncProviderDocumentsForUser = async (user) => {
  if (user.role !== "provider") return;
  try {
    // Required here to avoid a circular import at module load.
    const ProviderProfile = require("../models/ProviderProfile");
    const ProviderApplication = require("../models/ProviderApplication");
    const provider = await ProviderProfile.findOne({ userId: user._id });
    const application = provider
      ? await ProviderApplication.findOne({ providerId: provider._id }).sort({ createdAt: -1 })
      : null;
    if (provider && application && application.status !== "draft") {
      await syncProviderDocuments({ providerId: provider._id, applicationId: application._id, userId: user._id });
    }
  } catch (err) {
    console.warn("Provider document bridge failed (safe to retry):", err.code || err.name);
  }
};

/**
 * Bind and bridge the provider's newly uploaded service-specific UserDocuments into independent
 * ProviderDocument records scoped strictly to this ServiceAccess (`serviceAccessId`).
 */
const syncServiceApplicationDocuments = async ({ providerId, applicationId = null, serviceAccessId, catalog, userId, session, reapply = false }) => {
  const result = { created: 0, skipped: 0, failed: [], missingRequired: [] };
  const requirements = catalog?.requirementsDetail?.documents || [];
  const docs = await UserDocument.find({ userId, serviceCatalogId: catalog._id, serviceAccessId: null,
    isActiveVersion: true, documentType: { $in: requirements.map(r => r.key) } })
    .sort({ uploadedAt: -1, createdAt: -1 }).session(session);
  if (reapply) {
    await ProviderDocument.updateMany({ providerId, serviceAccessId, isActiveVersion: true }, { $set: { isActiveVersion: false } }, { session });
    await UserDocument.updateMany({ userId, serviceAccessId, serviceCatalogId: catalog._id, isActiveVersion: true }, { $set: { isActiveVersion: false } }, { session });
  }
  for (const req of requirements) {
    const doc = docs.find(d => d.documentType === req.key);
    const valid = doc && ['pending_review','pending','approved','accepted','resubmitted_pending_review'].includes(doc.status) &&
      (!req.expiryRequired || doc.expiresAt) && (!doc.expiresAt || new Date(doc.expiresAt).getTime() > Date.now()) &&
      !require('./documentRules.service').fileProblem(require('./documentRules.service').toRule(req, 'service'), { originalname: doc.originalFileName, size: doc.fileSize });
    if (!valid) { if (req.required !== false) result.missingRequired.push(req.key); continue; }
    const fileUrl = buildFileUrl(doc);
    if (!fileUrl) { result.failed.push({ documentId: String(doc._id), reason: 'no file reference' }); continue; }
    const previous = await ProviderDocument.findOne({ providerId, serviceAccessId, requirementKey: req.key }).sort({ version: -1 }).session(session);
    if (previous?.isActiveVersion !== false && previous) throw new Error('Active application document already exists');
    await ProviderDocument.create([{ ...(applicationId ? { applicationId } : {}), serviceAccessId, providerId,
      documentType: mapDocumentType(doc.documentType) || doc.documentType, requirementKey: req.key,
      version: (previous?.version || 0) + 1, previousDocumentId: previous?._id || null, isActiveVersion: true,
      userDocumentId: doc._id, expiresAt: doc.expiresAt || null, fileUrl, fileName: doc.originalFileName, status: 'pending' }], { session });
    const bound = await UserDocument.updateOne({ _id: doc._id, userId, serviceCatalogId: catalog._id, serviceAccessId: null, isActiveVersion: true }, { $set: { serviceAccessId } }, { session });
    if (bound.modifiedCount !== 1) throw new Error('Service document changed during submission');
    // Pin staged advisory to the exact access in the same transaction as evidence binding.
    if (doc.evidenceSha256) await require('../models/DocumentAdvisory').updateOne({_id:doc._id,userId,serviceCatalogId:catalog._id,serviceAccessId:null,evidenceSha256:doc.evidenceSha256},{$set:{serviceAccessId}},{session});
    result.created++;
  }
  return result;
};

module.exports = {
  syncProviderDocuments,
  syncProviderDocumentsForUser,
  syncServiceApplicationDocuments,
  mapDocumentType,
  buildFileUrl
};
