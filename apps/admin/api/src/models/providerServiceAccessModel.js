// A provider service application (SCHEMA.md 4.12, state machine 5.4, v3): an approved provider applies to offer ONE
// catalog service, and that application has its own requirements review, assessment and final decision. One row per
// provider and catalog item (re-applying after a rejection reuses the row). Applying for three services makes three
// independent rows: approving one never approves another.
//
// Writers: the Client API creates it (submitted), answers an info request and records online exam results
// (assessment.status/result/scorePercent and status assessment_in_progress/passed/failed). Everything else is Admin.
const mongoose = require('mongoose');
const {
  ACCESS_STATUSES,
  APPLICATION_ASSESSMENT_TYPES,
  APPLICATION_ASSESSMENT_STATUSES,
  ASSESSMENT_RESULTS,
  REQUIREMENTS_STATUSES,
  HISTORY_ACTORS,
} = require('../constants');

const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, required: true },
    actor: { type: String, enum: HISTORY_ACTORS, required: true },
    by: { type: mongoose.Schema.Types.ObjectId }, // a staff id (admin) or the provider's user id
    note: { type: String, trim: true, maxlength: 500 },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { _id: false }
);

const providerServiceAccessSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
    status: {
      type: String,
      enum: { values: ACCESS_STATUSES, message: 'Invalid service application status' },
      required: true,
      default: 'submitted',
    },
    requestedAt: { type: Date, required: true }, // set on every (re-)application
    providerNote: { type: String, trim: true, maxlength: 1000 }, // what the provider wrote when applying
    requirementsStatus: { type: String, enum: REQUIREMENTS_STATUSES },
    requirementsNote: { type: String, trim: true, maxlength: 1000 }, // shown to the provider
    infoRequest: {
      type: new mongoose.Schema(
        {
          message: { type: String, trim: true, minlength: 5, maxlength: 1000, required: true },
          requestedAt: { type: Date, required: true },
          requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
          response: { type: String, trim: true, maxlength: 2000 },
          respondedAt: Date,
        },
        { _id: false }
      ),
      default: undefined,
    },
    assessment: {
      type: new mongoose.Schema(
        {
          type: { type: String, enum: APPLICATION_ASSESSMENT_TYPES },
          overridden: { type: Boolean, default: false }, // the admin changed the service's default type
          status: { type: String, enum: APPLICATION_ASSESSMENT_STATUSES },
          result: { type: String, enum: ASSESSMENT_RESULTS },
          practicalExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'PracticalExam' },
          onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam' },
          availableFrom: Date, // online exam window for this provider
          availableUntil: Date,
          scheduledTimezone: { type: String, trim: true, default: 'Africa/Cairo' },
          assignmentNote: { type: String, trim: true, maxlength: 1000 },
          assignedAt: Date,
          assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
          maxAttempts: { type: Number, min: 1, max: 10 }, // overrides the exam's own limit
          scorePercent: { type: Number, min: 0, max: 100 },
          retakeCount: { type: Number, min: 0, default: 0 },
        },
        { _id: false }
      ),
      default: undefined,
    },
    reviewedAt: Date, // approve or reject time
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    reviewStartedAt: Date,
    reviewStartedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    documentsApprovedAt: Date,
    documentsApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    approvedAt: Date,
    failedAt: Date,
    resultRecordedAt: Date,
    resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    revokedAt: Date,
    revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    revocationReason: { type: String, trim: true, maxlength: 500 },
    history: { type: [historySchema], default: undefined }, // the audit trail the provider and the admin both see
    internalNotes: {
      type: [
        new mongoose.Schema(
          {
            note: { type: String, trim: true, minlength: 2, maxlength: 2000, required: true },
            createdAt: { type: Date, required: true, default: Date.now },
            createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
          },
          { _id: true }
        ),
      ],
      default: [],
    },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

providerServiceAccessSchema.index({ providerId: 1, catalogId: 1 }, { unique: true });
providerServiceAccessSchema.index({ status: 1, requestedAt: 1 });
providerServiceAccessSchema.index({ catalogId: 1, status: 1 });

// SCHEMA.md: each reason (5 to 500 characters) is required in its status and forbidden in any other
const reasonRule = (doc, field, status) => {
  const value = doc[field];
  if (doc.status === status && !(value && value.length >= 5)) {
    doc.invalidate(field, `${field} (5 to 500 characters) is required when the status is ${status}`);
  }
  if (doc.status !== status && value) doc.invalidate(field, `${field} is only allowed when the status is ${status}`);
};

providerServiceAccessSchema.pre('validate', function () {
  reasonRule(this, 'rejectionReason', 'rejected');
  reasonRule(this, 'revocationReason', 'revoked');
});

// v2/v3 status normalizer so legacy and canonical statuses read uniformly
providerServiceAccessSchema.statics.normalizeStatus = (status) => {
  if (status === 'requested' || status === 'new') return 'submitted';
  if (status === 'requirements_incomplete') return 'action_required';
  if (status === 'in_assessment') return 'assessment_scheduled';
  return status;
};

module.exports = mongoose.model('ProviderServiceAccess', providerServiceAccessSchema, 'providerserviceaccesses');
