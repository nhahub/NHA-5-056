// The general interview of a provider application (SCHEMA.md 4.8, v3), online or offline. It is the last step of the
// initial verification (documents -> interview -> eligible to apply for services). Created and managed by the Admin
// API; the Client API reads it (never `notes`) and writes only the provider's actions: confirmedAt and
// rescheduleRequest. status tracks the meeting; result tracks the outcome (pending, passed, failed, absent).
const mongoose = require('mongoose');
const { ASSESSMENT_TYPES, ASSESSMENT_STATUSES, ASSESSMENT_RESULTS, RESCHEDULE_STATUSES } = require('../constants');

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

const interviewSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderApplication', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
    interviewType: {
      type: String,
      enum: { values: ASSESSMENT_TYPES, message: 'interviewType must be online or offline' },
      required: true,
    },
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, min: 10, max: 240 },
    meetingUrl: { type: String, trim: true }, // https link, required when online
    location: { type: String, trim: true, minlength: 3, maxlength: 300 }, // required when offline
    description: { type: String, trim: true, maxlength: 1000 }, // instructions the provider reads
    interviewerName: { type: String, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: { values: ASSESSMENT_STATUSES, message: 'Invalid interview status' },
      required: true,
      default: 'scheduled',
    },
    result: {
      type: String,
      enum: { values: ASSESSMENT_RESULTS, message: 'Invalid interview result' },
      required: true,
      default: 'pending', // set once, when completed (or absent)
    },
    notes: { type: String, trim: true, maxlength: 2000 }, // staff only
    confirmedAt: Date, // the provider confirmed attendance
    rescheduleRequest: { type: rescheduleRequestSchema, default: undefined },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // the last staff who changed it
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

interviewSchema.index({ applicationId: 1 });
interviewSchema.index({ status: 1, scheduledAt: 1 });

// Online needs a meeting link, offline needs a place
interviewSchema.pre('validate', function () {
  if (this.interviewType === 'online' && !this.meetingUrl) {
    this.invalidate('meetingUrl', 'meetingUrl is required for an online interview');
  }
  if (this.interviewType === 'offline' && !this.location) {
    this.invalidate('location', 'location is required for an offline interview');
  }
});

module.exports = mongoose.model('Interview', interviewSchema, 'interviews');
