// A practical exam (SCHEMA.md 4.9, v3). Since v3 practical exams belong to ONE provider service application
// (serviceAccessId): there is no general practical exam in the initial provider verification any more. Rows without
// serviceAccessId are v2 history (an exam of the whole application) and are only shown, never required.
// The examiner records a score per checklist item, an overall score, notes and the result (passed, failed, absent).
// Admin writes it; the Client API reads it and writes only confirmedAt and rescheduleRequest (the provider's actions).
const mongoose = require('mongoose');
const { ASSESSMENT_TYPES, ASSESSMENT_STATUSES, ASSESSMENT_RESULTS, RESCHEDULE_STATUSES } = require('../constants');

const checklistItemSchema = new mongoose.Schema(
  {
    item: { type: String, required: true, trim: true, maxlength: 200 },
    passed: { type: Boolean, default: null }, // empty until the examiner marks it
    score: { type: Number, min: 0, max: 100, default: null },
    maxScore: { type: Number, min: 1, max: 100, default: 10 },
    note: { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const reschedulingHistorySchema = new mongoose.Schema(
  {
    examType: { type: String, enum: ASSESSMENT_TYPES, required: true },
    scheduledAt: { type: Date, required: true },
    durationMinutes: Number,
    timezone: { type: String, trim: true, maxlength: 80, default: 'Africa/Cairo' },
    meetingPlatform: { type: String, trim: true, maxlength: 80 },
    meetingUrl: { type: String, trim: true },
    locationName: { type: String, trim: true, maxlength: 150 },
    location: { type: String, trim: true, maxlength: 300 },
    governorate: { type: String, trim: true, maxlength: 80 },
    locationDetails: { type: String, trim: true, maxlength: 500 },
    description: { type: String, trim: true, maxlength: 1000 },
    rescheduledAt: { type: Date, required: true },
    rescheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const rescheduleRequestSchema = new mongoose.Schema(
  {
    reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
    preferredTimes: { type: String, trim: true, maxlength: 300 },
    requestedAt: { type: Date, required: true },
    status: { type: String, enum: RESCHEDULE_STATUSES, default: 'pending' },
    decidedAt: Date,
    decisionNote: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const practicalExamSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderApplication',
      required: function () {
        return !this.serviceAccessId;
      },
    },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess' },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
    title: { type: String, trim: true, maxlength: 150 },
    checklist: { type: [checklistItemSchema], default: undefined },
    requiredSkills: { type: [String], default: undefined },
    criteria: { type: [String], default: undefined },
    examType: {
      type: String,
      enum: { values: ASSESSMENT_TYPES, message: 'examType must be online or offline' },
      required: true,
    },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, min: 5, max: 480 },
    timezone: { type: String, trim: true, maxlength: 80, default: 'Africa/Cairo' },
    meetingPlatform: { type: String, trim: true, maxlength: 80 }, // optional platform label (Zoom, Google Meet, Teams...)
    meetingUrl: { type: String, trim: true }, // https link, required when online
    locationName: { type: String, trim: true, maxlength: 150 }, // clinic / training center name when offline
    location: { type: String, trim: true, minlength: 3, maxlength: 300 }, // full address, required when offline
    governorate: { type: String, trim: true, maxlength: 80 }, // governorate when offline
    locationDetails: { type: String, trim: true, maxlength: 500 }, // floor / landmarks / arrival instructions
    description: { type: String, trim: true, maxlength: 1000 }, // instructions the provider reads
    examinerName: { type: String, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: { values: ASSESSMENT_STATUSES, message: 'Invalid exam status' },
      required: true,
      default: 'scheduled',
    },
    result: {
      type: String,
      enum: { values: ASSESSMENT_RESULTS, message: 'Invalid exam result' },
      required: true,
      default: 'pending',
    },
    overallScore: { type: Number, min: 0, max: 100 },
    feedback: { type: String, trim: true, maxlength: 1000 }, // evaluation notes / feedback
    notes: { type: String, trim: true, maxlength: 2000 }, // staff only
    completedAt: Date,
    confirmedAt: Date,
    resultRecordedAt: Date,
    resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    reschedulingHistory: { type: [reschedulingHistorySchema], default: undefined },
    rescheduleRequest: { type: rescheduleRequestSchema, default: undefined },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

practicalExamSchema.index({ applicationId: 1 });
practicalExamSchema.index({ serviceAccessId: 1 });
practicalExamSchema.index({ status: 1, scheduledAt: 1 });

practicalExamSchema.pre('validate', function () {
  // Online needs a meeting link, offline needs a physical location address
  if (this.examType === 'online' && !this.meetingUrl) {
    this.invalidate('meetingUrl', 'meetingUrl is required for an online exam');
  }
  if (this.examType === 'offline' && !this.location) {
    this.invalidate('location', 'location is required for an offline exam');
  }
});

module.exports = mongoose.model('PracticalExam', practicalExamSchema, 'practicalexams');
