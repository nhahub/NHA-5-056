const mongoose = require("mongoose");

// The general interview of a provider application (SCHEMA.md 4.8, v3). The Admin API creates and decides it.
// The Client API reads it and writes ONLY the provider's own actions: confirmedAt (confirm attendance) and
// rescheduleRequest (ask for another time). Staff-only fields (notes, reviewedBy) are not declared here, so a
// Client read can never return them.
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

const interviewSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderApplication", required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile" },
    interviewType: { type: String, enum: ["online", "offline"], required: true },
    scheduledAt: { type: Date, required: true },
    durationMinutes: Number,
    meetingUrl: { type: String, trim: true },
    location: { type: String, trim: true },
    description: { type: String, trim: true },
    interviewerName: { type: String, trim: true },
    status: {
      type: String,
      enum: ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "absent"],
      default: "scheduled"
    },
    result: { type: String, enum: ["pending", "passed", "failed", "absent"], default: "pending" },
    confirmedAt: Date,
    rescheduleRequest: { type: rescheduleRequestSchema, default: undefined }
  },
  { timestamps: true }
);

interviewSchema.index({ applicationId: 1 });
interviewSchema.index({ status: 1, scheduledAt: 1 });

module.exports = mongoose.model("Interview", interviewSchema, "interviews");
