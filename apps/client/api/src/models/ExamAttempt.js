const mongoose = require("mongoose");

// One attempt at an online exam (SCHEMA.md 4.22, v3), always tied to ONE provider service application.
// The Client API creates it (in_progress) with a SERVER-side expiresAt, saves answers, submits and grades the
// objective questions. The Admin API grades short answers by hand. Same indexes as the Admin API.
const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    optionId: mongoose.Schema.Types.ObjectId,
    selectedOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    boolValue: Boolean,
    text: { type: String, trim: true, maxlength: 5000 },
    isCorrect: { type: Boolean, default: null },
    pointsAwarded: { type: Number, default: null },
    maxPoints: Number,
    needsManualGrading: { type: Boolean, default: false },
    feedback: String
  },
  { _id: false }
);

const optionOrderSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    optionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] }
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    examId: { type: mongoose.Schema.Types.ObjectId, ref: "OnlineExam", required: true },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess", required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["in_progress", "submitted", "graded", "expired"], default: "in_progress" },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: Date,
    isExpired: { type: Boolean, default: false },
    gradedAt: Date,
    gradedBy: mongoose.Schema.Types.ObjectId,
    graderNotes: String,
    resultsReleased: { type: Boolean, default: true },
    releasedAt: Date,
    releasedBy: mongoose.Schema.Types.ObjectId,
    questionOrder: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    optionOrders: { type: [optionOrderSchema], default: undefined },
    answers: { type: [answerSchema], default: [] },
    autoPoints: Number,
    manualPoints: Number,
    totalPoints: Number,
    scorePercent: Number,
    passed: { type: Boolean, default: null }
  },
  { timestamps: true }
);

examAttemptSchema.index({ serviceAccessId: 1, attemptNumber: 1 }, { unique: true });
examAttemptSchema.index(
  { serviceAccessId: 1 },
  { unique: true, partialFilterExpression: { status: "in_progress" }, name: "one_open_attempt_per_application" }
);
examAttemptSchema.index({ examId: 1, status: 1 });
examAttemptSchema.index({ status: 1, submittedAt: 1 });

module.exports = mongoose.model("ExamAttempt", examAttemptSchema, "examattempts");
