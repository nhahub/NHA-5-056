// The provider side of v3 service applications (SCHEMA.md 4.12 / 5.4).
//   Available services : the live catalog services the provider's TYPE is eligible for, with the provider's status
//   Apply              : one independent application per service, after every check below passes
//   My applications    : each application with its requirements, assessment and history (the audit trail)
// Providers never create a service. Applying needs: general verification done, an eligible provider type, a live
// service, the service's minimum experience, its required documents uploaded, and (v2 rule) the rating rule.
const mongoose = require("mongoose");
const ProviderProfile = require("../models/ProviderProfile");
const Profession = require("../models/Profession");
const ServiceCatalog = require("../models/ServiceCatalog");
const ServiceAccess = require("../models/ServiceAccess");
const PracticalExam = require("../models/PracticalExam");
const Interview = require("../models/Interview");
const ProviderApplication = require("../models/ProviderApplication");
const { UserDocument } = require("../models/UserDocument");
const ProviderDocument = require("../models/ProviderDocument");
const AdminNotification = require("../models/AdminNotification");
const { httpError, isObjectId, escapeRegex, readText } = require("../utils/httpError");
const { providerOfUser, ELIGIBLE_ACCESS_FILTER } = require("./providerEligibility.service");
const { relationsFor, shapeService } = require("./catalog.service");
const { syncServiceApplicationDocuments, mapDocumentType, buildFileUrl } = require("./providerDocument.service");
const { saveUserDocumentToR2 } = require("./document.service");
const { sendNotification } = require("./notification.service");
const documentRules = require("./documentRules.service");

const { isLiveOf, assessmentOf, minPriceOf, additionalOf } = ServiceCatalog;
const { normalizeStatus } = ServiceAccess;

const REAPPLY_COOLDOWN_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;
const OPEN = [
  "new",
  "submitted",
  "under_review",
  "action_required",
  "resubmitted_pending_review",
  "requirements_incomplete",
  "assessment_pending",
  "assessment_scheduled",
  "assessment_in_progress",
  "passed",
  "requested",
  "in_assessment"
];

// ---------- helpers ----------

const mapDocState = (status) => {
  if (status === "approved" || status === "accepted") return "approved";
  if (status === "resubmitted_pending_review") return "resubmitted_pending_review";
  if (status === "rejected" || status === "replacement_required") return "rejected";
  if (status === "pending" || status === "pending_review") return "pending";
  return "missing";
};

// Strict service-scoped documents:
// * When an application (`access`) exists: read ONLY ProviderDocument rows with `serviceAccessId: access._id`.
// * Before applying (`!access`): read ONLY UserDocument rows uploaded specifically for `catalog._id` (`serviceCatalogId`).
// General registration documents or documents from another service application are NEVER reused.
const serviceDocumentStates = async (userId, catalog, access = null) => {
  const requirements = catalog.requirementsDetail?.documents || [];
  if (!requirements.length) return [];

  if (access?._id) {
    const provDocs = await ProviderDocument.find({ providerId: access.providerId, serviceAccessId: access._id })
      .sort({ version: -1, createdAt: -1 })
      .lean();
    return requirements.map((requirement) => {
      const docsForKey = provDocs.filter((d) => (d.requirementKey || d.documentType) === requirement.key);
      const active = docsForKey.find((d) => d.isActiveVersion !== false) || null;
      const state = active && (!requirement.expiryRequired || active.expiresAt) && (!active.expiresAt || new Date(active.expiresAt).getTime() > Date.now()) ? mapDocState(active.status) : "missing";
      return {
        key: requirement.key,
        nameAr: requirement.nameAr,
        nameEn: requirement.nameEn,
        description: requirement.description || null,
        required: requirement.required !== false,
        acceptedFormats: requirement.acceptedFormats?.length ? requirement.acceptedFormats : ["pdf", "jpg", "jpeg", "png"],
        maxSizeMb: requirement.maxSizeMb || 5,
        expiryRequired: requirement.expiryRequired === true,
        state,
        rawStatus: active?.status || null,
        version: active?.version || (docsForKey.length || 1),
        replacementRequired: state === "rejected" || (state === "missing" && Boolean(active)),
        documentId: active?._id || null,
        userDocumentId: active?.userDocumentId || null,
        originalFileName: active?.fileName || null,
        fileName: active?.fileName || null,
        fileSize: null,
        mimeType: null,
        uploadedAt: active?.createdAt || null,
        expiresAt: active?.expiresAt || null,
        reviewedAt: active?.reviewedAt || null,
        rejectionReason: active?.rejectionReason || null,
        history: docsForKey.map((doc) => ({
          id: doc._id,
          version: doc.version || 1,
          isActiveVersion: doc.isActiveVersion !== false,
          fileName: doc.fileName,
          status: doc.status,
          uploadedAt: doc.createdAt,
          reviewedAt: doc.reviewedAt || null,
          rejectionReason: doc.rejectionReason || null
        }))
      };
    });
  }

  const uploads = await UserDocument.find({
    userId,
    serviceCatalogId: catalog._id,
    serviceAccessId: null,
    isActiveVersion: true,
    documentType: { $in: requirements.map((r) => r.key) }
  })
    .select("documentType status rejectionReason uploadedAt expiresAt originalFileName fileSize mimeType version")
    .lean();

  return requirements.map((requirement) => {
    const upload = uploads.find((u) => u.documentType === requirement.key);
    const state = upload && (!requirement.expiryRequired || upload.expiresAt) && (!upload.expiresAt || new Date(upload.expiresAt).getTime() > Date.now()) ? mapDocState(upload.status) : "missing";
    return {
      key: requirement.key,
      nameAr: requirement.nameAr,
      nameEn: requirement.nameEn,
      description: requirement.description || null,
      required: requirement.required !== false,
      acceptedFormats: requirement.acceptedFormats?.length ? requirement.acceptedFormats : ["pdf", "jpg", "jpeg", "png"],
      maxSizeMb: requirement.maxSizeMb || 5,
      expiryRequired: requirement.expiryRequired === true,
      state,
      rawStatus: upload?.status || null,
      version: upload?.version || 1,
      replacementRequired: state === "rejected",
      documentId: upload?._id || null,
      userDocumentId: upload?._id || null,
      originalFileName: upload?.originalFileName || null,
      fileName: upload?.originalFileName || null,
      fileSize: upload?.fileSize ?? null,
      mimeType: upload?.mimeType || null,
      uploadedAt: upload?.uploadedAt || null,
      expiresAt: upload?.expiresAt || null,
      reviewedAt: null,
      rejectionReason: upload?.rejectionReason || null,
      history: []
    };
  });
};

// v2 rating rule: ratingAvg >= minRating and < maxRating; a provider with no ratings only sees services without a rule
const passesRatingRule = (provider, catalog) => {
  const rule = catalog.eligibility;
  if (!rule || (rule.minRating == null && rule.maxRating == null)) return true;
  if (!provider.ratingCount) return false;
  if (rule.minRating != null && provider.ratingAvg < rule.minRating) return false;
  if (rule.maxRating != null && provider.ratingAvg >= rule.maxRating) return false;
  return true;
};

// Everything that blocks THIS provider from applying (empty = may apply)
const reapplyAllowed = (access, now = Date.now()) => {
  if (!access) return true;
  const status = normalizeStatus(access.status);
  if (['draft', 'not_requested'].includes(status)) return true;
  if (!['rejected', 'revoked'].includes(status)) return false;
  const since = status === 'rejected' ? access.reviewedAt : access.revokedAt;
  return (!since || now - new Date(since).getTime() >= REAPPLY_COOLDOWN_DAYS * DAY) &&
    (!access.rejectionCooldownUntil || new Date(access.rejectionCooldownUntil).getTime() <= now);
};
const editableStatuses = ['submitted', 'under_review', 'action_required', 'resubmitted_pending_review', 'requirements_incomplete'];
const isUsableDocument = d => ['pending','approved','resubmitted_pending_review'].includes(d.state) &&
  (!d.expiryRequired || Boolean(d.expiresAt)) && (!d.expiresAt || new Date(d.expiresAt).getTime() > Date.now());
const applyBlockers = ({ provider, catalog, documents, access }) => {
  const blockers = [];
  if (!provider.isApproved) blockers.push("not_verified");
  if (!(catalog.professionIds || []).some((id) => String(id) === String(provider.professionId))) blockers.push("provider_type_not_eligible");
  if (!isLiveOf(catalog)) blockers.push("service_not_available");
  const years = catalog.requirementsDetail?.experienceYears;
  if (years != null && (provider.yearsOfExperience || 0) < years) blockers.push(`experience_below:${years}`);
  documents.filter((d) => d.required && !isUsableDocument(d)).forEach((d) => blockers.push(`document_missing:${d.key}`));
  if (!passesRatingRule(provider, catalog)) blockers.push("rating_rule");
  if (access) {
    const status = normalizeStatus(access.status);
    if (OPEN.includes(access.status)) blockers.push("already_applied");
    if (status === "approved") blockers.push("already_approved");
    if (status === "failed") blockers.push("application_failed");
    if (!OPEN.includes(access.status) && !["approved","failed","rejected","revoked","draft","not_requested"].includes(status)) blockers.push("invalid_status");
    if (status === "rejected" || status === "revoked") {
      const since = status === "rejected" ? access.reviewedAt : access.revokedAt;
      if (!reapplyAllowed(access)) {
        const until = Math.max(since ? new Date(since).getTime() + REAPPLY_COOLDOWN_DAYS * DAY : 0, access.rejectionCooldownUntil ? new Date(access.rejectionCooldownUntil).getTime() : 0);
        blockers.push(`cooldown_until:${new Date(until).toISOString()}`);
      }
    }
  }
  return blockers;
};

// The provider-facing shape of an application (never staff notes)
const shapeApplication = (access, catalog) => {
  const catalogAssess = catalog ? assessmentOf(catalog) : null;
  const rawType = access.assessment?.overridden === true || access.documentsApprovedAt ? access.assessment?.type : (catalogAssess ? (catalogAssess.required ? catalogAssess.defaultType : "none") : access.assessment?.type);
  const type = rawType === "online" ? "practical" : rawType || (catalogAssess?.required ? "practical" : "none");
  const normalized = normalizeStatus(access.status);
  return {
    id: access._id,
    applicationNumber: String(access._id).slice(-6).toUpperCase(),
    status: normalized,
    requestedAt: access.requestedAt || access.createdAt,
    updatedAt: access.updatedAt,
    reviewStartedAt: access.reviewStartedAt || null,
    documentsApprovedAt: access.documentsApprovedAt || null,
    service: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn, imageUrl: catalog.imageUrl || null } : null,
    requirementsStatus: access.requirementsStatus || "pending",
    requirementsNote: access.requirementsNote || null,
    infoRequest: access.infoRequest
      ? { message: access.infoRequest.message, requestedAt: access.infoRequest.requestedAt, response: access.infoRequest.response || null, respondedAt: access.infoRequest.respondedAt || null }
      : null,
    assessment: {
      type,
      status: access.assessment?.status || null,
      result: access.assessment?.result || null
    },
    rejectionReason: access.rejectionReason || null,
    revocationReason: access.revocationReason || null,
    approvedAt: access.approvedAt || (normalized === "approved" ? access.reviewedAt : null),
    failedAt: access.failedAt || null,
    resultRecordedAt: access.resultRecordedAt || null,
    history: (access.history || []).map((h) => ({
      status: normalizeStatus(h.status),
      at: h.at,
      actor: h.actor,
      note: h.note || null,
      meta: h.meta || null
    }))
  };
};

const shapeExamForProvider = (exam) => ({
  id: exam._id,
  serviceAccessId: exam.serviceAccessId || null,
  title: exam.title || null,
  examType: exam.examType,
  scheduledAt: exam.scheduledAt,
  durationMinutes: exam.durationMinutes || null,
  timezone: exam.timezone || "Africa/Cairo",
  meetingPlatform: exam.examType === "online" ? exam.meetingPlatform || null : null,
  meetingUrl: exam.examType === "online" ? exam.meetingUrl || null : null,
  locationName: exam.examType === "offline" ? exam.locationName || null : null,
  location: exam.examType === "offline" ? exam.location || null : null,
  governorate: exam.examType === "offline" ? exam.governorate || null : null,
  locationDetails: exam.examType === "offline" ? exam.locationDetails || null : null,
  instructions: exam.description || null,
  examinerName: exam.examinerName || null,
  evaluatorName: exam.examinerName || null,
  requiredSkills: exam.requiredSkills || [],
  criteria: exam.criteria || [],
  status: exam.status,
  result: exam.result,
  feedback: exam.result !== "pending" ? exam.feedback || null : null,
  evaluationNotes: exam.result !== "pending" ? exam.feedback || null : null,
  completedAt: exam.completedAt || null,
  confirmedAt: exam.confirmedAt || null,
  resultRecordedAt: exam.resultRecordedAt || null,
  reschedulingHistory: (exam.reschedulingHistory || []).map((entry) => ({
    examType: entry.examType,
    scheduledAt: entry.scheduledAt,
    timezone: entry.timezone || "Africa/Cairo",
    meetingPlatform: entry.meetingPlatform || null,
    locationName: entry.locationName || null,
    location: entry.location || null,
    rescheduledAt: entry.rescheduledAt,
    reason: entry.reason || null
  })),
  rescheduleRequest: exam.rescheduleRequest || null
});

const findMyApplication = async (provider, id) => {
  if (!isObjectId(id)) throw httpError(404, "Application not found.", "NOT_FOUND");
  const access = await ServiceAccess.findOne({ _id: id, providerId: provider._id });
  if (!access) throw httpError(404, "Application not found.", "NOT_FOUND");
  return access;
};

// ---------- available services ----------

// GET /api/provider/services/available?categoryId=&q=
const listAvailableServices = async (user, query = {}) => {
  const provider = await providerOfUser(user._id);
  const filter = { ...ServiceCatalog.liveFilter(), professionIds: provider.professionId };
  if (isObjectId(query.categoryId)) filter.categoryId = query.categoryId;
  if (typeof query.q === "string" && query.q.trim()) {
    const pattern = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), "i");
    filter.$and = [...filter.$and, { $or: [{ nameAr: pattern }, { nameEn: pattern }] }];
  }
  const page = Math.max(1, Math.min(100000, parseInt(query.page, 10) || 1));
  const limit = Math.max(1, Math.min(100, parseInt(query.limit, 10) || 24));
  const [catalogs, accesses, total] = await Promise.all([
    ServiceCatalog.find(filter).sort({ isFeatured: -1, displayOrder: 1, createdAt: -1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    ServiceAccess.find({ providerId: provider._id }).lean(),
    ServiceCatalog.countDocuments(filter)
  ]);
  const relations = await relationsFor(catalogs);
  const accessOf = new Map(accesses.map((a) => [String(a.catalogId), a]));
  const uploads = await UserDocument.find({
    userId: user._id,
    serviceCatalogId: { $in: catalogs.map((c) => c._id) },
    serviceAccessId: null,
    isActiveVersion: true
  })
    .select("documentType serviceCatalogId status expiresAt")
    .lean();
  const uploadedByCatalog = new Map();
  uploads
    .filter((u) => ["pending_review","pending","approved","accepted","resubmitted_pending_review"].includes(u.status) && (!u.expiresAt || new Date(u.expiresAt).getTime() > Date.now()))
    .forEach((u) => {
      const k = String(u.serviceCatalogId);
      if (!uploadedByCatalog.has(k)) uploadedByCatalog.set(k, new Map());
      uploadedByCatalog.get(k).set(u.documentType, u);
    });

  return {
    verified: provider.isApproved === true, total, page, limit,
    items: catalogs.map((catalog) => {
      const access = accessOf.get(String(catalog._id));
      const assessment = assessmentOf(catalog);
      const requiredDocs = (catalog.requirementsDetail?.documents || []).filter((d) => d.required !== false);
      const years = catalog.requirementsDetail?.experienceYears ?? null;
      const uploadedKeys = uploadedByCatalog.get(String(catalog._id)) || new Map();
      const missingDocs = access && !reapplyAllowed(access) ? [] : requiredDocs.filter((d) => !uploadedKeys.has(d.key) || (d.expiryRequired && !uploadedKeys.get(d.key)?.expiresAt)).map((d) => d.key);
      return {
        ...shapeService(catalog, relations(catalog)),
        descriptionAr: catalog.descriptionAr || null,
        descriptionEn: catalog.descriptionEn || null,
        requirements: {
          qualifications: catalog.requirementsDetail?.qualifications || [],
          experienceYears: years,
          skills: catalog.requirementsDetail?.skills || [],
          certificates: catalog.requirementsDetail?.certificates || [],
          documents: (catalog.requirementsDetail?.documents || []).map((d) => ({ key: d.key, nameAr: d.nameAr, nameEn: d.nameEn, required: d.required !== false })),
          additional: additionalOf(catalog)
        },
        assessmentType: assessment.required ? assessment.defaultType : "none",
        application: access ? { id: access._id, status: normalizeStatus(access.status) } : null,
        readiness: {
          experienceMet: years == null || (provider.yearsOfExperience || 0) >= years,
          missingDocuments: missingDocs,
          ratingRuleMet: passesRatingRule(provider, catalog)
        }
      };
    })
  };
};

// GET /api/provider/services/available/:catalogId   one service with this provider's documents and blockers
const getAvailableService = async (user, catalogId) => {
  if (!isObjectId(catalogId)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  const provider = await providerOfUser(user._id);
  const catalog = await ServiceCatalog.findById(catalogId).lean();
  if (!catalog || !isLiveOf(catalog)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  const [relations, access] = await Promise.all([
    relationsFor([catalog]),
    ServiceAccess.findOne({ providerId: provider._id, catalogId: catalog._id }).lean()
  ]);
  const documents = await serviceDocumentStates(user._id, catalog, reapplyAllowed(access) ? null : access);
  const assessment = assessmentOf(catalog);
  const blockers = applyBlockers({ provider, catalog, documents, access });
  return {
    ...shapeService(catalog, relations(catalog)),
    descriptionAr: catalog.descriptionAr || null,
    descriptionEn: catalog.descriptionEn || null,
    requirements: {
      qualifications: catalog.requirementsDetail?.qualifications || [],
      experienceYears: catalog.requirementsDetail?.experienceYears ?? null,
      skills: catalog.requirementsDetail?.skills || [],
      certificates: catalog.requirementsDetail?.certificates || [],
      additional: additionalOf(catalog)
    },
    documents,
    eligibility: { minRating: catalog.eligibility?.minRating ?? null, maxRating: catalog.eligibility?.maxRating ?? null },
    assessmentType: assessment.required ? assessment.defaultType : "none",
    practicalChecklist: assessment.required && assessment.defaultType === "practical" ? [...(catalog.practicalChecklist || []), ...(catalog.assessment?.requiredSkills || []), ...(catalog.assessment?.criteria || [])] : [],
    application: access ? shapeApplication(access, catalog) : null,
    canUploadDocuments: reapplyAllowed(access) && blockers.every(b => b.startsWith("document_missing:")),
    blockers
  };
};

const validateCurrentRule = (catalog, key, file, expiresAt) => {
  const req = (catalog?.requirementsDetail?.documents || []).find(d => d.key === key);
  if (!req) throw httpError(400, "Unknown document requirement for this service.", "UNKNOWN_REQUIREMENT");
  const rule = documentRules.toRule(req, "service");
  const problem = documentRules.fileProblem(rule, file);
  if (problem) throw httpError(400, problem, "FILE_NOT_ACCEPTED");
  if (rule.expiryRequired && !expiresAt) throw httpError(400, "Document expiry is required.", "EXPIRY_REQUIRED");
  if (expiresAt && !(new Date(expiresAt).getTime() > Date.now())) throw httpError(400, "Invalid or expired document.", "DOCUMENT_EXPIRED");
  return rule;
};

// POST /api/provider/services/:catalogId/documents/:requirementKey/upload
const uploadServiceDocument = async (user, catalogId, requirementKey, file, { expiresAt = null, advisoryConsent = false } = {}) => {
  if (!isObjectId(catalogId)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  if (!file) throw httpError(400, "Please attach a document file.", "FILE_REQUIRED");
  const provider = await providerOfUser(user._id);
  const catalog = await ServiceCatalog.findById(catalogId).lean();
  if (!catalog || !isLiveOf(catalog)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");

  const access = await ServiceAccess.findOne({ providerId: provider._id, catalogId: catalog._id }).lean();
  const blockers = applyBlockers({ provider, catalog, documents: [], access });
  if (!reapplyAllowed(access) || blockers.length) throw httpError(403, "You cannot upload documents for this service yet.", "NOT_ELIGIBLE");

  const rule = validateCurrentRule(catalog, requirementKey, file, expiresAt);

  await saveUserDocumentToR2(user, {
    documentType: requirementKey,
    file,
    serviceCatalogId: catalog._id,
    serviceAccessId: null,
    status: "pending_review",
    expiresAt,
    matchedRule: rule, advisoryConsent,
    beforePersist: async session => {
      const latest = await ServiceAccess.findOne({ providerId: provider._id, catalogId: catalog._id }).session(session);
      const currentProvider = await ProviderProfile.findById(provider._id).session(session).lean();
      const currentCatalog = await ServiceCatalog.findById(catalog._id).session(session).lean();
      if (!currentProvider || !currentCatalog || !reapplyAllowed(latest) || applyBlockers({ provider: currentProvider, catalog: currentCatalog, documents: [], access: latest }).length) throw httpError(409, "Service eligibility changed.", "CHANGED_MEANWHILE");
      validateCurrentRule(currentCatalog, requirementKey, file, expiresAt);
      // Serialize service uploads/submissions for this provider using its existing profile row (no extra collection).
      await ProviderProfile.updateOne({ _id: provider._id, isApproved: true }, { $set: { updatedAt: new Date() } }, { session });
    }
  });

  // If the provider hasn't submitted yet, return refreshed catalog service view
  return getAvailableService(user, String(catalog._id));
};

// ---------- apply ----------

// POST /api/provider/service-applications   { catalogId, note? }
const apply = async (user, { catalogId, note }) => {
  if (!isObjectId(catalogId)) throw httpError(400, "catalogId is required.", "VALIDATION_ERROR");
  const providerNote = readText(note, "note", { max: 1000 });
  const provider = await providerOfUser(user._id);
  const catalog = await ServiceCatalog.findById(catalogId).lean();
  if (!catalog) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  const [documents, existing, generalApp] = await Promise.all([
    serviceDocumentStates(user._id, catalog, null),
    ServiceAccess.findOne({ providerId: provider._id, catalogId: catalog._id }),
    ProviderApplication.findOne({ providerId: provider._id }).select("_id").lean()
  ]);
  if (existing && normalizeStatus(existing.status) === "failed") {
    throw httpError(409, "You cannot automatically reapply after failing a practical assessment for this service.", "APPLICATION_FAILED");
  }
  const blockers = applyBlockers({ provider, catalog, documents, access: existing });
  if (blockers.length) {
    const code = blockers.includes("not_verified") ? "NOT_VERIFIED" : blockers.includes("already_applied") || blockers.includes("already_approved") ? "ALREADY_APPLIED" : "NOT_ELIGIBLE";
    throw httpError(code === "ALREADY_APPLIED" ? 409 : 400, "You cannot apply for this service yet.", code, { details: blockers });
  }

  const now = new Date();
  const history = { status: "submitted", at: now, actor: "provider", by: user._id, ...(providerNote ? { note: providerNote.slice(0, 500) } : {}) };
  let access;
  await mongoose.connection.transaction(async session => {
  const currentProvider = await ProviderProfile.findById(provider._id).session(session).lean();
  const currentCatalog = await ServiceCatalog.findById(catalog._id).session(session).lean();
  if (!currentProvider || !currentCatalog) throw httpError(409, "Service eligibility changed.", "CHANGED_MEANWHILE");
  const fresh = await ServiceAccess.findOne({ providerId: provider._id, catalogId: catalog._id }).session(session);
  if (String(fresh?._id || "") !== String(existing?._id || "") || fresh?.status !== existing?.status) throw httpError(409, "Application changed.", "CHANGED_MEANWHILE");
  if (applyBlockers({provider: currentProvider, catalog: currentCatalog, documents: [], access: fresh}).length) throw httpError(409, "Service eligibility changed.", "CHANGED_MEANWHILE");
  await ProviderProfile.updateOne({ _id: provider._id, isApproved: true }, { $set: { updatedAt: new Date() } }, { session });
  if (existing) {
    // Re-applying after a rejection or a revocation reuses the row: a clean, new application
    access = await ServiceAccess.findOneAndUpdate(
      { _id: existing._id, status: existing.status },
      {
        $set: { status: "submitted", requestedAt: now, providerUserId: user._id, providerNote: providerNote || null, requirementsStatus: "pending" },
        $unset: {
          reviewedAt: 1, reviewedBy: 1, reviewStartedAt: 1, reviewStartedBy: 1, documentsApprovedAt: 1, documentsApprovedBy: 1,
          failedAt: 1, resultRecordedAt: 1, resultRecordedBy: 1, rejectionReason: 1, revokedAt: 1, revokedBy: 1, revocationReason: 1,
          approvedAt: 1, infoRequest: 1, assessment: 1, requirementsNote: 1, decisionReason: 1, revokeReason: 1
        },
        $push: { history }
      },
      { returnDocument: "after", session }
    );
    if (!access) throw httpError(409, "This application changed meanwhile. Reload and try again.", "CHANGED_MEANWHILE");
  } else {
    try {
      [access] = await ServiceAccess.create([{
        providerId: provider._id,
        providerUserId: user._id,
        catalogId: catalog._id,
        status: "submitted",
        requestedAt: now,
        providerNote: providerNote || undefined,
        requirementsStatus: "pending",
        rejectionReason: undefined,
        revocationReason: undefined,
        history: [history]
      }], { session });
    } catch (error) {
      if (error.code === 11000) throw httpError(409, "You already applied for this service.", "ALREADY_APPLIED");
      throw error;
    }
  }

  // Create fresh, strictly isolated service-specific ProviderDocument rows for THIS application
  const synced = await syncServiceApplicationDocuments({
    providerId: provider._id,
    applicationId: generalApp?._id || null,
    serviceAccessId: access._id,
    catalog: currentCatalog,
    userId: user._id, session, reapply: Boolean(existing)
  });
  if (synced.failed.length || synced.missingRequired.length) throw httpError(409, "Required service documents changed. Upload again.", "DOCUMENTS_CHANGED");
  });

  const shortId = String(access._id).slice(-6).toUpperCase();
  await Promise.all([
    sendNotification({
      userId: user._id,
      role: "provider",
      type: "service_access_requested",
      title: "تم إرسال طلب الخدمة بنجاح",
      body: `تم إرسال طلبك لخدمة «${catalog.nameAr}» (#${shortId}) وهو بانتظار مراجعة الإدارة.`,
      titleEn: "Service Application Submitted",
      bodyEn: `Your application #${shortId} for "${catalog.nameEn || catalog.nameAr}" has been submitted and is awaiting admin review.`,
      referenceType: "application",
      referenceId: access._id
    }),
    AdminNotification.create({
      permission: "services",
      type: "service_access_requested",
      title: `New Service Application #${shortId}`,
      titleAr: `طلب خدمة جديد #${shortId}`,
      body: `${provider.fullName || "Provider"} applied for "${catalog.nameEn || catalog.nameAr}".`,
      bodyAr: `تقدّم ${provider.fullName || "مقدم خدمة"} بطلب لتقديم خدمة «${catalog.nameAr}».`,
      entityType: "service_access",
      entityId: access._id,
      applicationId: access._id,
      providerId: provider._id,
      catalogId: catalog._id,
      link: `/services/applications/${access._id}`,
      eventKey: `service_access_requested:${access._id}:${now.getTime()}`
    }).catch(() => null)
  ]);

  return getMyApplication(user, String(access._id));
};

// POST /api/provider/service-applications/:id/documents/:requirementKey/replace
// Replace a rejected (or pending) document INSIDE the same service application while preserving prior versions and accepted docs.
const replaceApplicationDocument = async (user, id, requirementKey, file, { expiresAt = null, advisoryConsent = false } = {}) => {
  if (!file) throw httpError(400, "Please select a replacement file to upload.", "FILE_REQUIRED");
  const provider = await providerOfUser(user._id);
  const access = await findMyApplication(provider, id);
  const status = normalizeStatus(access.status);
  if (!editableStatuses.includes(status)) {
    throw httpError(400, `Cannot replace documents when application is ${status}.`, "INVALID_STATUS");
  }
  const catalog = await ServiceCatalog.findById(access.catalogId).lean();
  if (!catalog) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  const reqDef = (catalog.requirementsDetail?.documents || []).find((d) => d.key === requirementKey);
  if (!reqDef) throw httpError(400, "Unknown document requirement for this service.", "UNKNOWN_REQUIREMENT");

  const rule = validateCurrentRule(catalog, requirementKey, file, expiresAt);

  const generalApp = await ProviderApplication.findOne({ providerId: provider._id }).select("_id").lean();
  let newVersion, createdProvDoc, prevProvDoc;
  const now = new Date();
  const docLabelEn = reqDef.nameEn || requirementKey;
  const docLabelAr = reqDef.nameAr || docLabelEn;
  await saveUserDocumentToR2(user, {
    documentType: requirementKey, file, serviceAccessId: access._id, serviceCatalogId: catalog._id,
    status: "resubmitted_pending_review", expiresAt, matchedRule: rule, advisoryConsent,
    beforePersist: async session => {
      const current = await ServiceAccess.findOne({ _id: access._id, providerId: provider._id }).session(session);
      if (!current || !editableStatuses.includes(normalizeStatus(current.status))) throw httpError(409, "Application changed.", "CHANGED_MEANWHILE");
      const latestCatalog = await ServiceCatalog.findById(current.catalogId).session(session).lean();
      validateCurrentRule(latestCatalog, requirementKey, file, expiresAt);
      prevProvDoc = await ProviderDocument.findOne({ providerId: provider._id, serviceAccessId: access._id,
        $or: [{ requirementKey }, { requirementKey: null, documentType: requirementKey }], isActiveVersion: { $ne: false } }).sort({ version: -1 }).session(session);
      if (["approved", "accepted"].includes(prevProvDoc?.status)) throw httpError(400, "Approved documents cannot be replaced.", "DOCUMENT_APPROVED");
      const lastVersion = await ProviderDocument.findOne({ providerId: provider._id, serviceAccessId: access._id, $or: [{ requirementKey }, { requirementKey: null, documentType: requirementKey }] }).sort({ version: -1 }).session(session);
      newVersion = (lastVersion?.version || 0) + 1;
      if (prevProvDoc) {
        const changed = await ProviderDocument.updateOne({ _id: prevProvDoc._id, status: prevProvDoc.status, isActiveVersion: { $ne: false } }, { $set: { isActiveVersion: false } }, { session });
        if (changed.modifiedCount !== 1) throw httpError(409, "Document changed.", "CHANGED_MEANWHILE");
      }
    },
    afterPersist: async (userDoc, session) => {
      [createdProvDoc] = await ProviderDocument.create([{ ...(generalApp?._id ? { applicationId: generalApp._id } : {}),
        serviceAccessId: access._id, providerId: provider._id, documentType: mapDocumentType(requirementKey) || requirementKey,
        requirementKey, version: newVersion, isActiveVersion: true, previousDocumentId: prevProvDoc?._id || null,
        userDocumentId: userDoc._id, expiresAt: userDoc.expiresAt || null, fileUrl: buildFileUrl(userDoc),
        fileName: userDoc.originalFileName, status: "resubmitted_pending_review" }], { session });
      const changed = await ServiceAccess.findOneAndUpdate({ _id: access._id, providerId: provider._id, status: { $in: editableStatuses } },
        { $set: { status: "resubmitted_pending_review", requirementsStatus: "pending" }, $push: { history: {
          status: "resubmitted_pending_review", at: now, actor: "provider", by: user._id,
          note: `Replacement uploaded for ${docLabelEn} (v${newVersion})`,
          meta: { action: "document_replaced", requirementKey, version: newVersion, documentId: createdProvDoc._id }
        } } }, { session, returnDocument: "after" });
      if (!changed) throw httpError(409, "Application changed.", "CHANGED_MEANWHILE");
    }
  });

  const shortId = String(access._id).slice(-6).toUpperCase();
  await Promise.all([
    sendNotification({
      userId: user._id,
      role: "provider",
      type: "service_document_resubmitted",
      title: "تم استلام المستند البديل",
      body: `تم رفع نسخة جديدة (v${newVersion}) لمستند «${docLabelAr}» في طلب «${catalog.nameAr}» (#${shortId}) وبانتظار مراجعة الإدارة.`,
      titleEn: "Replacement Document Received",
      bodyEn: `Replacement v${newVersion} for "${docLabelEn}" in "${catalog.nameEn || catalog.nameAr}" (Application #${shortId}) has been uploaded and is pending review.`,
      referenceType: "application",
      referenceId: access._id
    }),
    AdminNotification.create({
      permission: "services",
      type: "service_document_resubmitted",
      title: `Replacement Document Uploaded (#${shortId})`,
      titleAr: `مستند بديل بانتظار المراجعة (#${shortId})`,
      body: `${provider.fullName || "Provider"} uploaded replacement v${newVersion} for "${docLabelEn}" in "${catalog.nameEn || catalog.nameAr}".`,
      bodyAr: `رفع ${provider.fullName || "مقدم الخدمة"} نسخة بديلة (v${newVersion}) لمستند «${docLabelAr}» في طلب «${catalog.nameAr}».`,
      entityType: "service_access",
      entityId: access._id,
      applicationId: access._id,
      providerId: provider._id,
      catalogId: catalog._id,
      link: `/services/applications/${access._id}`,
      eventKey: `service_document_resubmitted:${createdProvDoc._id}`
    }).catch(() => null)
  ]);

  return getMyApplication(user, String(access._id));
};

// ---------- my applications ----------

// GET /api/provider/service-applications?status=open|approved|closed|all
const listMyApplications = async (user, query = {}) => {
  const provider = await providerOfUser(user._id);
  const filter = { providerId: provider._id };
  if (query.status === "open") filter.status = { $in: OPEN };
  else if (query.status === "approved") filter.status = "approved";
  else if (query.status === "closed") filter.status = { $in: ["failed", "rejected", "revoked"] };
  const accesses = await ServiceAccess.find(filter).sort({ updatedAt: -1 }).lean();
  const catalogs = await ServiceCatalog.find({ _id: { $in: accesses.map((a) => a.catalogId) } }).lean();
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  const exams = await PracticalExam.find({ serviceAccessId: { $in: accesses.map((a) => a._id) }, status: { $in: ["scheduled", "confirmed"] } })
    .select("serviceAccessId scheduledAt")
    .lean();
  const nextExamOf = new Map(exams.map((e) => [String(e.serviceAccessId), e.scheduledAt]));
  return accesses.map((access) => ({
    ...shapeApplication(access, catalogOf.get(String(access.catalogId))),
    history: undefined,
    nextExamAt: nextExamOf.get(String(access._id)) || null
  }));
};

// GET /api/provider/service-applications/:id
const getMyApplication = async (user, id) => {
  const provider = await providerOfUser(user._id);
  const access = (await findMyApplication(provider, id)).toObject();
  const catalog = await ServiceCatalog.findById(access.catalogId).lean();
  const [exams, documents] = await Promise.all([
    PracticalExam.find({ serviceAccessId: access._id }).sort({ createdAt: -1 }).lean(),
    catalog ? serviceDocumentStates(user._id, catalog, access) : []
  ]);
  const mandatoryPool = documents.filter((d) => d.required !== false);
  const docsPool = mandatoryPool;
  return {
    ...shapeApplication(access, catalog),
    documents,
    canReplaceDocuments: editableStatuses.includes(normalizeStatus(access.status)),
    documentsSummary: {
      total: docsPool.length,
      approved: docsPool.filter((d) => d.state === "approved").length,
      pending: docsPool.filter((d) => d.state === "pending" || d.state === "resubmitted_pending_review").length,
      rejected: docsPool.filter((d) => d.state === "rejected").length,
      missing: docsPool.filter((d) => d.state === "missing").length
    },
    practicalExams: exams.filter((e) => e.status !== "rescheduled").map(shapeExamForProvider)
  };
};

// GET /api/provider/practical-exams   all scheduled/completed practical assessments across this provider's service applications
const listMyPracticalAssessments = async (user) => {
  const provider = await providerOfUser(user._id);
  const accesses = await ServiceAccess.find({ providerId: provider._id }).sort({ updatedAt: -1 }).lean();
  if (!accesses.length) return [];
  const [exams, catalogs] = await Promise.all([
    PracticalExam.find({ serviceAccessId: { $in: accesses.map((a) => a._id) }, status: { $ne: "rescheduled" } })
      .sort({ scheduledAt: -1, createdAt: -1 })
      .lean(),
    ServiceCatalog.find({ _id: { $in: accesses.map((a) => a.catalogId) } }).lean()
  ]);
  const accessOf = new Map(accesses.map((a) => [String(a._id), a]));
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  return exams.map((exam) => {
    const access = accessOf.get(String(exam.serviceAccessId));
    const catalog = access ? catalogOf.get(String(access.catalogId)) : null;
    return {
      ...shapeExamForProvider(exam),
      applicationId: exam.serviceAccessId,
      applicationStatus: access ? normalizeStatus(access.status) : null,
      service: catalog
        ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn, imageUrl: catalog.imageUrl || null }
        : null
    };
  });
};

// POST /api/provider/service-applications/:id/info-response   { response }
// The admin asked for more information / documents: the provider answers.
const respondToInfoRequest = async (user, id, { response }) => {
  const text = readText(response, "response", { min: 2, max: 2000, required: true });
  const provider = await providerOfUser(user._id);
  const access = await findMyApplication(provider, id);
  if (!["action_required", "requirements_incomplete"].includes(access.status) || !access.infoRequest?.message) {
    throw httpError(400, "Nothing was requested on this application.", "INVALID_STATUS");
  }
  const now = new Date();
  const saved = await ServiceAccess.findOneAndUpdate(
    { _id: access._id, status: { $in: ["action_required", "requirements_incomplete"] } },
    {
      $set: { status: "resubmitted_pending_review", "infoRequest.response": text, "infoRequest.respondedAt": now, requirementsStatus: "pending" },
      $push: { history: { status: "resubmitted_pending_review", at: now, actor: "provider", by: user._id, note: text.slice(0, 500) } }
    },
    { returnDocument: "after" }
  );
  if (!saved) throw httpError(409, "This application changed meanwhile. Reload and try again.", "CHANGED_MEANWHILE");
  const catalog = await ServiceCatalog.findById(access.catalogId).select("nameAr nameEn").lean();
  const shortId = String(access._id).slice(-6).toUpperCase();
  await AdminNotification.create({
    permission: "services",
    type: "service_document_resubmitted",
    title: `Application Response Received (#${shortId})`,
    titleAr: `رد جديد على طلب خدمة (#${shortId})`,
    body: `${provider.fullName || "Provider"} responded on "${catalog?.nameEn || catalog?.nameAr || "Service"}".`,
    bodyAr: `أرسل ${provider.fullName || "مقدم الخدمة"} رداً على طلب خدمة «${catalog?.nameAr || ""}».`,
    entityType: "service_access",
    entityId: access._id,
    applicationId: access._id,
    providerId: provider._id,
    catalogId: access.catalogId,
    link: `/services/applications/${access._id}`,
    eventKey: `info_response:${access._id}:${now.getTime()}`
  }).catch(() => null);
  return getMyApplication(user, id);
};

// GET /api/provider/services/approved   what the provider may offer now
const listApprovedServices = async (user) => {
  const provider = await providerOfUser(user._id);
  if (!provider.isApproved) return [];
  const accesses = await ServiceAccess.find({ providerId: provider._id, ...ELIGIBLE_ACCESS_FILTER }).lean();
  const catalogs = await ServiceCatalog.find({ _id: { $in: accesses.map((a) => a.catalogId) } }).lean();
  const relations = await relationsFor(catalogs);
  const accessOf = new Map(accesses.map((a) => [String(a.catalogId), a]));
  return catalogs.filter(catalog => isLiveOf(catalog)).map((catalog) => ({
    ...shapeService(catalog, relations(catalog)),
    live: isLiveOf(catalog),
    applicationId: accessOf.get(String(catalog._id))?._id,
    approvedAt: accessOf.get(String(catalog._id))?.approvedAt || accessOf.get(String(catalog._id))?.reviewedAt || null,
    minPrice: minPriceOf(catalog)
  }));
};

// ---------- the provider's actions on an exam or an interview ----------

const confirmItem = async (Model, item) => {
  if (!["scheduled"].includes(item.status)) throw httpError(400, `This is already ${item.status}.`, "INVALID_STATUS");
  if (new Date(item.scheduledAt).getTime() < Date.now()) throw httpError(400, "This appointment already passed.", "TOO_LATE");
  const saved = await Model.findOneAndUpdate(
    { _id: item._id, status: "scheduled" },
    { $set: { status: "confirmed", confirmedAt: new Date() } },
    { returnDocument: "after" }
  );
  if (!saved) throw httpError(409, "This appointment changed meanwhile. Reload and try again.", "CHANGED_MEANWHILE");
  return saved;
};

const requestReschedule = async (Model, item, { reason, preferredTimes }) => {
  const why = readText(reason, "reason", { min: 5, max: 500, required: true });
  const when = readText(preferredTimes, "preferredTimes", { max: 300 });
  if (!["scheduled", "confirmed"].includes(item.status)) throw httpError(400, `This is already ${item.status}.`, "INVALID_STATUS");
  if (item.rescheduleRequest?.status === "pending") throw httpError(409, "You already asked for another time.", "ALREADY_REQUESTED");
  const saved = await Model.findOneAndUpdate(
    { _id: item._id, status: item.status, "rescheduleRequest.status": { $ne: "pending" } },
    { $set: { rescheduleRequest: { reason: why, preferredTimes: when || undefined, requestedAt: new Date(), status: "pending" } } },
    { returnDocument: "after", runValidators: true }
  );
  if (!saved) throw httpError(409, "This appointment changed meanwhile. Reload and try again.", "CHANGED_MEANWHILE");
  return saved;
};

const findMyPracticalExam = async (user, examId) => {
  if (!isObjectId(examId)) throw httpError(404, "Exam not found.", "NOT_FOUND");
  const provider = await providerOfUser(user._id);
  const exam = await PracticalExam.findById(examId).lean();
  if (!exam || !exam.serviceAccessId) throw httpError(404, "Exam not found.", "NOT_FOUND");
  const access = await ServiceAccess.findOne({ _id: exam.serviceAccessId, providerId: provider._id }).select("_id").lean();
  if (!access) throw httpError(404, "Exam not found.", "NOT_FOUND");
  return exam;
};

const confirmPracticalExam = async (user, examId) => shapeExamForProvider(await confirmItem(PracticalExam, await findMyPracticalExam(user, examId)));
const requestPracticalReschedule = async (user, examId, body) =>
  shapeExamForProvider(await requestReschedule(PracticalExam, await findMyPracticalExam(user, examId), body || {}));

const findMyInterview = async (user, interviewId) => {
  if (!isObjectId(interviewId)) throw httpError(404, "Interview not found.", "NOT_FOUND");
  const provider = await providerOfUser(user._id);
  const application = await ProviderApplication.findOne({ providerId: provider._id }).select("_id professionId").lean();
  const interview = application ? await Interview.findOne({ _id: interviewId, applicationId: application._id }).lean() : null;
  if (!interview) throw httpError(404, "Interview not found.", "NOT_FOUND");
  return { interview, provider, application };
};

const shapeInterview = (item) => ({
  id: item._id,
  interviewType: item.interviewType,
  scheduledAt: item.scheduledAt,
  durationMinutes: item.durationMinutes || null,
  meetingUrl: item.interviewType === "online" ? item.meetingUrl || null : null,
  location: item.interviewType === "offline" ? item.location || null : null,
  instructions: item.description || null,
  interviewerName: item.interviewerName || null,
  status: item.status,
  result: item.result,
  confirmedAt: item.confirmedAt || null,
  rescheduleRequest: item.rescheduleRequest || null
});

const confirmInterview = async (user, interviewId) => {
  const { interview } = await findMyInterview(user, interviewId);
  return shapeInterview(await confirmItem(Interview, interview));
};

const requestInterviewReschedule = async (user, interviewId, body) => {
  const { interview, provider } = await findMyInterview(user, interviewId);
  const profession = await Profession.findById(provider.professionId).select("verification").lean();
  if (profession?.verification?.allowRescheduling === false) {
    throw httpError(400, "Rescheduling is not allowed for this interview.", "RESCHEDULE_NOT_ALLOWED");
  }
  return shapeInterview(await requestReschedule(Interview, interview, body || {}));
};

module.exports = {
  listAvailableServices,
  getAvailableService,
  uploadServiceDocument,
  apply,
  listMyApplications,
  getMyApplication,
  replaceApplicationDocument,
  respondToInfoRequest,
  listApprovedServices,
  confirmPracticalExam,
  requestPracticalReschedule,
  listMyPracticalAssessments,
  confirmInterview,
  requestInterviewReschedule,
  shapeInterview,
  shapeExamForProvider,
  serviceDocumentStates, applyBlockers, reapplyAllowed, isUsableDocument
};
