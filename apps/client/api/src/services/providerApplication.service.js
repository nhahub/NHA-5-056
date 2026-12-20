const { sendNotification } = require("./notification.service");
const { notifyStaff } = require("./staffNotification.service");
const ProviderProfile = require("../models/ProviderProfile");
const ProviderApplication = require("../models/ProviderApplication");
const { ProviderVerification } = require("../models/ProviderVerification");
const { DocumentAuditLog } = require("../models/DocumentAuditLog");
const { getRequiredDocumentsStatus } = require("./document.service");
const { syncProviderDocuments } = require("./providerDocument.service");

/**
 * Validate Provider Application Eligibility & Documents
 * - Supports multiple documents of same type (e.g. experience certificates)
 * - Accepts documents in 'pending_review' status
 * - Rejects if mandatory document is missing or in 'rejected' status
 */
const validateProviderApplicationReadiness = async (userId, providerProfileId, session = null) => {
  const required = (await getRequiredDocumentsStatus({ _id: userId, role: "provider" }, session))
    .filter((r) => r.required && r.scope !== "service");
  const missingDocs = [], rejectedDocs = [], pendingDocs = [];
  for (const rule of required) {
    const info = { type: rule.documentType, label: rule.label, category: rule.category, authority: rule.authority };
    if (rule.status === "missing" || !rule.documentId) missingDocs.push(info);
    else if (rule.status === "rejected" || (rule.documents?.length ? rule.documents : [rule]).some(d => (rule.expiryRequired && !d.expiresAt) || (d.expiresAt && (!Number.isFinite(new Date(d.expiresAt).getTime()) || new Date(d.expiresAt).getTime() <= Date.now())))) {
      rejectedDocs.push({ ...info, reason: rule.rejectionReason });
    } else if (rule.status === "pending_review") pendingDocs.push(info);
    else if (rule.status !== "approved") rejectedDocs.push(info);
  }

  return {
    isReady: missingDocs.length === 0 && rejectedDocs.length === 0,
    missingDocs,
    rejectedDocs,
    pendingDocs
  };
};

/**
 * Create or Submit a Provider Application
 */
const createProviderApplication = async ({
  userId,
  licenseNumber,
  licenseExpiry
}) => {
  const {lockProviderEvidence,transaction}=require("./providerEvidenceMutation.service");
  const application = await transaction(async session => {
    const provider = await lockProviderEvidence(userId,session);

    if (!provider) {
      const error = new Error("Provider profile not found. Please complete your profile first.");
      error.statusCode = 404;
      throw error;
    }

    if (!provider.fullName || !provider.professionId) {
      throw Object.assign(new Error("Full name and profession are required."), { statusCode: 400 });
    }
    if (typeof licenseNumber !== "string" || !licenseNumber.trim() || licenseNumber.trim() === "DRAFT_PENDING" ||
        !Number.isFinite(new Date(licenseExpiry).getTime()) || new Date(licenseExpiry).getTime() <= Date.now()) {
      throw Object.assign(new Error("A valid license number and future expiry date are required."), { statusCode: 400 });
    }
    licenseNumber = licenseNumber.trim();
    if (provider.isApproved) {
      const error = new Error("This provider is already approved.");
      error.statusCode = 409;
      throw error;
    }

    // Prevent duplicate active applications
    const existingApplication = await ProviderApplication.findOne({
      providerId: provider._id,
      status: {
        $in: [
          "submitted",
          "under_review",
          "interview_required",
          "approved"
        ]
      }
    }).session(session);

    if (existingApplication) {
      const error = new Error(
        "You already have an active or approved application."
      );
      error.statusCode = 409;
      throw error;
    }

    // Validate documents readiness (accepts pending, blocks missing or rejected)
    const docReadiness = await validateProviderApplicationReadiness(userId, provider._id, session);

    if (!docReadiness.isReady) {
      let msg = "Cannot submit application:";
      if (docReadiness.missingDocs.length > 0) {
        const missingLabels = docReadiness.missingDocs.map((d) => `${d.label} (${d.type})`).join(", ");
        msg += ` Missing required documents: [${missingLabels}].`;
      }
      if (docReadiness.rejectedDocs.length > 0) {
        const rejectedLabels = docReadiness.rejectedDocs.map((d) => d.label).join(", ");
        msg += ` Rejected documents must be replaced: [${rejectedLabels}].`;
      }
      const error = new Error(msg);
      error.statusCode = 400;
      error.details = docReadiness;
      throw error;
    }

    // One application per provider (SCHEMA.md 4.6: the Admin API has a UNIQUE index on providerId), so the
    // existing record is updated instead of a second document being inserted - otherwise a re-application after a
    // rejection would fail with a duplicate-key error. The previous decision is cleared.
    let draft;
    try {
      draft = await ProviderApplication.findOneAndUpdate(
        { providerId: provider._id, status: { $in: ["draft", "rejected"] } },
        { $setOnInsert: { providerId: provider._id, professionId: provider.professionId, licenseNumber, licenseExpiry, status: "draft" } },
        { upsert: true, returnDocument: "after", runValidators: true, session }
      );
    } catch (error) {
      if (error.code === 11000) throw Object.assign(new Error("You already have an active or approved application."), { statusCode: 409 });
      throw error;
    }
    const sync = await syncProviderDocuments({ providerId: provider._id, applicationId: draft._id, userId }, session);
    if (sync.failed.length) throw Object.assign(new Error("Registration documents could not be synchronized for review. Please retry."), { statusCode: 503 });
    const application = await ProviderApplication.findOneAndUpdate(
      { _id: draft._id, providerId: provider._id, status: { $in: ["draft", "rejected"] }, ...(sync.reviewRevision > 0 ? {reviewRevision:sync.reviewRevision} : {$or:[{reviewRevision:0},{reviewRevision:{$exists:false}}]}) },
      { $inc:{reviewRevision:1}, $set: { professionId: provider.professionId, licenseNumber, licenseExpiry, status: "submitted", submittedAt: new Date(),
        decidedAt: null, decidedByAdminId: null, decisionReason: null, reviewedAt: null, reviewedBy: null, rejectionReason: null } },
      { returnDocument: "after", runValidators: true, session }
    );
    if (!application) throw Object.assign(new Error("You already have an active or approved application."), { statusCode: 409 });

    // Initialize or update ProviderVerification record
    await ProviderVerification.findOneAndUpdate(
      { providerId: provider._id },
      {
        $setOnInsert: {
          providerId: provider._id,
          userId,
          overallStatus: "in_progress"
        }
      },
      { upsert: true, returnDocument: "after", session }
    );

    // Audit log application submission
    await DocumentAuditLog.create([{
      targetType: "application",
      targetId: application._id,
      userId,
      action: "application_submitted",
      previousStatus: null,
      newStatus: "submitted",
      actorType: "user",
      actorId: userId.toString(),
      metadata: {
        licenseNumber,
        licenseExpiry
      }
    }], {session});
    return application;
  });

  const eventKey=`provider_application_submitted:${application._id}:${new Date(application.submittedAt).getTime()}`;
  await Promise.all([sendNotification({userId,role:'provider',type:'application_submitted',title:'تم تقديم طلب التسجيل',titleEn:'Registration submitted',body:'طلبك قيد المراجعة.',bodyEn:'Your registration is awaiting review.',referenceType:'application',referenceId:application._id,eventKey}),notifyStaff({permission:'providers',type:'application_submitted',title:'Provider registration submitted',titleAr:'طلب تسجيل مقدم خدمة',body:'A registration application is ready for review.',bodyAr:'يوجد طلب تسجيل جاهز للمراجعة.',entityType:'provider_application',entityId:application._id,link:`/providers/${application._id}`,eventKey})]);
  return application;
};

/**
 * Get current application status and verification stages for authenticated provider
 */
const getMyApplication = async (userId) => {
  const provider = await ProviderProfile.findOne({ userId });
  if (!provider) {
    const error = new Error("Provider profile not found.");
    error.statusCode = 404;
    throw error;
  }

  const application = await ProviderApplication.findOne({
    providerId: provider._id
  }).sort({ createdAt: -1 });

  const verification = await ProviderVerification.findOne({
    providerId: provider._id
  });

  // Retry mechanism for the shared-document bridge (SCHEMA.md 4.7): the bridge is idempotent, so re-running
  // it here repairs any document that failed to sync (or was uploaded after submission) without ever failing
  // this read.
  if (application && application.status !== "draft") {
    try {
      const synced = await syncProviderDocuments({
        providerId: provider._id,
        applicationId: application._id,
        userId
      });
      if (synced.failed.length) console.warn("Provider evidence reconciliation required");
    } catch (err) {
      console.warn("Provider document bridge retry failed:", err.code || err.name);
    }
  }

  return {
    provider,
    application,
    verification: verification ? {
      overallStatus: verification.overallStatus,
      identityVerification: verification.identityVerification,
      licenseVerification: verification.licenseVerification,
      experienceVerification: verification.experienceVerification,
      skillsAssessment: verification.skillsAssessment
    } : null
  };
};

module.exports = {
  createProviderApplication,
  validateProviderApplicationReadiness,
  getMyApplication
};
