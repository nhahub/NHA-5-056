// The provider's Verification Center (v3): every stage of the INITIAL verification in one answer.
//   registration -> documents (each one with the admin's decision) -> general interview -> eligible for services
// The old general practical exam is not a stage any more (exams belong to each service application).
// Then the service stage: how many services are approved / in progress.
const Profession = require("../models/Profession");
const ProviderApplication = require("../models/ProviderApplication");
const Interview = require("../models/Interview");
const ServiceAccess = require("../models/ServiceAccess");
const ServiceCatalog = require("../models/ServiceCatalog");
const { providerOfUser, coverageOf, ELIGIBLE_ACCESS_FILTER } = require("./providerEligibility.service");
const { getRequiredDocumentsStatus } = require("./document.service");
const { shapeInterview } = require("./serviceApplication.service");

const OPEN_SERVICE = ["submitted", "under_review", "requirements_incomplete", "assessment_pending", "assessment_scheduled", "assessment_in_progress", "passed", "failed", "requested", "in_assessment"];

// GET /api/provider/verification
const getVerification = async (user) => {
  const provider = await providerOfUser(user._id);
  const [profession, application, documents, services] = await Promise.all([
    provider.professionId ? Profession.findById(provider.professionId).lean() : null,
    ProviderApplication.findOne({ providerId: provider._id }).lean(),
    getRequiredDocumentsStatus(user),
    ServiceAccess.find({ providerId: provider._id }).select("status").lean()
  ]);
  const approvedAccess = provider.isApproved ? await ServiceAccess.find({ providerId: provider._id, ...ELIGIBLE_ACCESS_FILTER }).select("catalogId").lean() : [];
  const approvedCount = approvedAccess.length ? await ServiceCatalog.countDocuments({ _id: { $in: approvedAccess.map(a => a.catalogId) }, ...ServiceCatalog.liveFilter() }) : 0;
  const interviews = application
    ? await Interview.find({ applicationId: application._id }).sort({ scheduledAt: -1 }).lean()
    : [];

  const interviewRequired = profession?.verification?.interviewRequired !== false;
  const general = documents.filter((doc) => doc.scope !== "service");
  const required = general.filter((doc) => doc.required);
  const validExpiry = rule => (rule.documents?.length ? rule.documents : [rule]).every(doc =>
    (!rule.expiryRequired || doc.expiresAt) && (!doc.expiresAt || (Number.isFinite(new Date(doc.expiresAt).getTime()) && new Date(doc.expiresAt).getTime() > Date.now())));
  const docsState = {
    total: general.length,
    required: required.length,
    approved: required.filter((d) => d.status === "approved" && validExpiry(d)).length,
    pending: general.filter((d) => d.status === "pending_review").length,
    rejected: general.filter((d) => d.status === "rejected").length,
    missing: required.filter((d) => d.status === "missing").length
  };

  const missingProfile = [];
  if (!provider.fullName) missingProfile.push("fullName");
  if (!provider.professionId) missingProfile.push("providerType");
  if (!provider.photoUrl) missingProfile.push("photo");
  if (!coverageOf(provider).length) missingProfile.push("serviceArea");

  const latestInterview = interviews.find(i => i.status !== "rescheduled") || null;
  const interviewPassed = interviews.some((i) => i.status === "completed" && i.result === "passed");
  const status = application?.status || "draft";
  const verified = provider.isApproved === true;

  const stage = (done, current) => (done ? "completed" : current ? "current" : "pending");
  const registrationDone = missingProfile.filter((m) => m !== "serviceArea" && m !== "photo").length === 0;
  const submitted = status !== "draft";
  const documentsDone = docsState.missing === 0 && docsState.rejected === 0 && docsState.approved === docsState.required;
  const interviewDone = !interviewRequired || interviewPassed;

  return {
    verified,
    providerType: profession
      ? {
          id: profession._id,
          nameAr: profession.nameAr || profession.name,
          nameEn: profession.nameEn || profession.name,
          interviewRequired,
          interviewMode: profession.verification?.interviewMode || "both",
          interviewDurationMinutes: profession.verification?.interviewDurationMinutes || 30,
          allowRescheduling: profession.verification?.allowRescheduling !== false,
          instructions: profession.verification?.instructions || null
        }
      : null,
    profile: { complete: missingProfile.length === 0, missing: missingProfile },
    application: application
      ? {
          id: application._id,
          status,
          submittedAt: application.submittedAt || null,
          decisionReason: application.rejectionReason || application.decisionReason || null
        }
      : { id: null, status: "draft", submittedAt: null, decisionReason: null },
    documents: { ...docsState, items: general },
    interview: {
      required: interviewRequired,
      passed: interviewPassed,
      latest: latestInterview ? shapeInterview(latestInterview) : null,
      history: interviews.filter(i => i !== latestInterview).map(shapeInterview)
    },
    services: {
      approved: approvedCount,
      inProgress: services.filter((s) => OPEN_SERVICE.includes(s.status)).length,
      rejected: services.filter((s) => ["rejected", "revoked"].includes(s.status)).length
    },
    stages: [
      { key: "registration", status: stage(registrationDone && submitted, !submitted) },
      { key: "documents", status: stage(documentsDone || verified, submitted && !documentsDone) },
      { key: "interview", status: interviewRequired ? stage(interviewDone || verified, documentsDone && !interviewDone) : "skipped" },
      { key: "eligible", status: stage(verified, documentsDone && interviewDone && !verified) }
    ]
  };
};

module.exports = { getVerification };
