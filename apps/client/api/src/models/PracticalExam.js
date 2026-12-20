const mongoose = require("mongoose");

// A practical exam (SCHEMA.md 4.9, v3). Since v3 it belongs to ONE provider service application (serviceAccessId);
// rows without it are v2 general exams kept as history. The Admin API creates and grades it. The Client API reads it
// and writes ONLY confirmedAt and rescheduleRequest (the provider's actions). notes (staff only) is not declared.
const reschedulingHistorySchema = new mongoose.Schema(
  {
    examType: { type: String, enum: ["online", "offline"], required: true },
    scheduledAt: { type: Date, required: true },
    durationMinutes: Number,
    timezone: { type: String, default: "Africa/Cairo" },
    meetingPlatform: { type: String, trim: true },
    meetingUrl: { type: String, trim: true },
    locationName: { type: String, trim: true },
    location: { type: String, trim: true },
    governorate: { type: String, trim: true },
    locationDetails: { type: String, trim: true },
    description: { type: String, trim: true },
    rescheduledAt: { type: Date, required: true },
    rescheduledBy: mongoose.Schema.Types.ObjectId,
    reason: { type: String, trim: true }
  },
  { _id: false }
);

const rescheduleRequestSchema = new mongoose.Schema(
  {
    reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
    preferredTimes: { type: String, trim: true, maxlength: 300 },
    requestedAt: { type: Date, required: true },
    status: { type: String, enum: ["pending", "approved", "declined"], default: "pending" },
    decidedAt: Date,
    decisionNote: String
  },
  { _id: false }
);

const practicalExamSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderApplication",
      required: function () {
        return !this.serviceAccessId;
      }
    },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess" },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile" },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog" },
    title: String,
    checklist: {
      type: [
        {
          _id: false,
          item: String,
          passed: { type: Boolean, default: null },
          score: { type: Number, default: null },
          maxScore: Number,
          note: String
        }
      ],
      default: undefined
    },
    requiredSkills: { type: [String], default: undefined },
    criteria: { type: [String], default: undefined },
    examType: { type: String, enum: ["online", "offline"], required: true },
    scheduledAt: { type: Date, required: true },
    durationMinutes: Number,
    timezone: { type: String, default: "Africa/Cairo" },
    meetingPlatform: { type: String, trim: true },
    meetingUrl: { type: String, trim: true },
    locationName: { type: String, trim: true },
    location: { type: String, trim: true },
    governorate: { type: String, trim: true },
    locationDetails: { type: String, trim: true },
    description: { type: String, trim: true },
    examinerName: String,
    status: {
      type: String,
      enum: ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "absent"],
      default: "scheduled"
    },
    result: { type: String, enum: ["pending", "passed", "failed", "absent"], default: "pending" },
    overallScore: Number,
    feedback: String,
    completedAt: Date,
    confirmedAt: Date,
    resultRecordedAt: Date,
    resultRecordedBy: mongoose.Schema.Types.ObjectId,
    reschedulingHistory: { type: [reschedulingHistorySchema], default: undefined },
    rescheduleRequest: { type: rescheduleRequestSchema, default: undefined }
  },
  { timestamps: true }
);

practicalExamSchema.index({ applicationId: 1 });
practicalExamSchema.index({ serviceAccessId: 1 });
practicalExamSchema.index({ status: 1, scheduledAt: 1 });

module.exports = mongoose.model("PracticalExam", practicalExamSchema, "practicalexams");
