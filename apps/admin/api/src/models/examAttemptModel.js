// One attempt of a provider at an online exam (SCHEMA.md 4.22, v3), always tied to ONE provider service application.
// The Client API creates it (in_progress, with a server-side expiresAt), saves answers, submits and grades the
// objective questions. The Admin API grades short answers by hand (needsManualGrading) and finishes the grading.
const mongoose = require('mongoose');
const { ATTEMPT_STATUSES } = require('../constants');

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    optionId: { type: mongoose.Schema.Types.ObjectId },
    selectedOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    boolValue: { type: Boolean },
    text: { type: String, trim: true, maxlength: 5000 },
    isCorrect: { type: Boolean, default: null },
    pointsAwarded: { type: Number, min: 0, default: null },
    maxPoints: { type: Number, min: 0 },
    needsManualGrading: { type: Boolean, default: false },
    feedback: { type: String, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const optionOrderSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    optionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam', required: true },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ATTEMPT_STATUSES, required: true, default: 'in_progress' },
    startedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    submittedAt: Date,
    isExpired: { type: Boolean, default: false },
    gradedAt: Date,
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    graderNotes: { type: String, trim: true, maxlength: 2000 },
    resultsReleased: { type: Boolean, default: true },
    releasedAt: Date,
    releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    questionOrder: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    optionOrders: { type: [optionOrderSchema], default: undefined },
    answers: { type: [answerSchema], default: [] },
    autoPoints: { type: Number, min: 0 },
    manualPoints: { type: Number, min: 0 },
    totalPoints: { type: Number, min: 0 },
    scorePercent: { type: Number, min: 0, max: 100 },
    passed: { type: Boolean, default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

examAttemptSchema.index({ serviceAccessId: 1, attemptNumber: 1 }, { unique: true });
// One attempt in progress per application at a time
examAttemptSchema.index(
  { serviceAccessId: 1 },
  { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_open_attempt_per_application' }
);
examAttemptSchema.index({ examId: 1, status: 1 });
examAttemptSchema.index({ status: 1, submittedAt: 1 });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema, 'examattempts');
