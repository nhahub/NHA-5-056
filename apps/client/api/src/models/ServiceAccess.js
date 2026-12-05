const mongoose = require("mongoose");

// Provider service applications (SCHEMA.md 4.12 / 5.4, v3) - the shared `providerserviceaccesses` collection.
// One row per provider and catalog service: applying for three services makes three independent applications.
// The Client API creates it (submitted), re-applies after a rejection, answers an info request, and records the
// result of an online exam. Every other change is the Admin API's (review, assessment, approval).
const SERVICE_APPLICATION_STATUSES = [
  "draft",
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
  "failed",
  "approved",
  "rejected",
  "revoked"
];
// v2 values still found in rows written before the v3 migration (requested = submitted,
// in_assessment = assessment_scheduled); not_requested is a v1 value.
const LEGACY_STATUSES = ["requested", "in_assessment", "not_requested"];

const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, required: true },
    actor: { type: String, enum: ["provider", "admin", "system"], required: true },
    by: { type: mongoose.Schema.Types.ObjectId },
    note: { type: String, trim: true, maxlength: 500 },
    meta: { type: mongoose.Schema.Types.Mixed }
  },
  { _id: false }
);

const serviceAccessSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
      index: true
    },
    providerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true
    },
    catalogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCatalog",
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: [...SERVICE_APPLICATION_STATUSES, ...LEGACY_STATUSES],
      default: "submitted",
      index: true
    },
    requestedAt: { type: Date, default: null },
    providerNote: { type: String, trim: true, maxlength: 1000 },
    applicationData: { type: mongoose.Schema.Types.Mixed, default: undefined },
    requirementsStatus: { type: String },
    requirementsNote: { type: String },
    infoRequest: {
      type: new mongoose.Schema(
        {
          message: String,
          requestedAt: Date,
          requestedBy: mongoose.Schema.Types.ObjectId,
          response: { type: String, trim: true, maxlength: 2000 },
          respondedAt: Date
        },
        { _id: false }
      ),
      default: undefined
    },
    assessment: {
      type: new mongoose.Schema(
        {
          type: String,
          overridden: Boolean,
          status: String,
          result: String,
          practicalExamId: mongoose.Schema.Types.ObjectId,
          onlineExamId: mongoose.Schema.Types.ObjectId,
          availableFrom: Date,
          availableUntil: Date,
          scheduledTimezone: { type: String, trim: true, default: "Africa/Cairo" },
          assignmentNote: { type: String, trim: true, maxlength: 1000 },
          assignedAt: Date,
          assignedBy: mongoose.Schema.Types.ObjectId,
          maxAttempts: Number,
          scorePercent: Number,
          retakeCount: Number
        },
        { _id: false }
      ),
      default: undefined
    },
    approvedAt: { type: Date },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    reviewStartedAt: { type: Date, default: null },
    reviewStartedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    documentsApprovedAt: { type: Date, default: null },
    documentsApprovedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    failedAt: { type: Date, default: null },
    resultRecordedAt: { type: Date, default: null },
    resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    rejectionReason: { type: String, trim: true, default: null },
    revokedAt: { type: Date, default: null },
    revokedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    revocationReason: { type: String, trim: true, default: null },
    history: { type: [historySchema], default: undefined },
    // v1 fields (kept so a read of an old row shows them)
    decisionReason: { type: String, trim: true, default: null },
    revokeReason: { type: String, trim: true, default: null },
    rejectionCooldownUntil: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    decidedByAdminId: { type: String, default: null }
  },
  {
    timestamps: true
  }
);

serviceAccessSchema.index({ providerId: 1, catalogId: 1 }, { unique: true });
serviceAccessSchema.index({ status: 1, requestedAt: 1 });

// v2/v3 status normalizer so legacy and canonical statuses read uniformly
const normalizeStatus = (status) => {
  if (status === "requested" || status === "new") return "submitted";
  if (status === "requirements_incomplete") return "action_required";
  if (status === "in_assessment") return "assessment_scheduled";
  return status;
};

const ServiceAccess = mongoose.model(
  "ServiceAccess",
  serviceAccessSchema,
  "providerserviceaccesses"
);

module.exports = ServiceAccess;
module.exports.SERVICE_APPLICATION_STATUSES = SERVICE_APPLICATION_STATUSES;
module.exports.normalizeStatus = normalizeStatus;
