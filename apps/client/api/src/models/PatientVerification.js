const mongoose = require("mongoose");

const patientVerificationSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PatientProfile",
      required: true,
      index: true
    },
    patientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    // R2 object keys — used by the Admin backend to generate fresh presigned GET URLs.
    // These are the authoritative references; never store presigned URLs here (they expire).
    idDocumentKey: {
      type: String,
      trim: true,
      default: null
    },
    selfieKey: {
      type: String,
      trim: true,
      default: null
    },
    // References to UserDocument records for audit / lineage
    idDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserDocument",
      default: null
    },
    selfieDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserDocument",
      default: null
    },
    // Legacy field — kept for backward-compat with old submissions that used URL paths.
    // New submissions use idDocumentKey / selfieKey above.
    idDocumentUrl: {
      type: String,
      trim: true,
      default: null
    },
    selfieUrl: {
      type: String,
      trim: true,
      default: null
    },
    status: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
      index: true
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: null
    },
    // Explicit staff authorization on a rejected attempt; never an identity approval.
    reusableEvidenceSlots: { type: [String], enum: ['idDocument','idBackDocument','selfie'], default: undefined },
    previousVerificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVerification' },
    // Immutable evidence manifest for new submissions; absent on historical records.
    evidenceVersion: { type: Number, enum: [1, 2] },
    idBackDocumentId: { type: mongoose.Schema.Types.ObjectId },
    idBackDocumentKey: { type: String, trim: true },
    idBackDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
    idDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
    selfieSha256: { type: String, match: /^[a-f0-9]{64}$/ },
    identitySnapshot: {
      fullName: String,
      dateOfBirth: Date
    },
    // What the AI read from the ID photos at submission, for staff to compare with the profile.
    // Shared with the Admin API model (same field names). Never the full national ID.
    cardRead: {
      birthDate: { type: Date, default: undefined },
      gender: { type: String, enum: ["male", "female"], default: undefined },
      nationalIdLast4: { type: String, match: /^\d{4}$/, default: undefined },
      cardExpiresAt: { type: Date, default: undefined },
      // Other accounts whose uploaded ID had the same number (keyed hash match).
      otherAccounts: { type: Number, min: 0, default: undefined }
    },
    // Opt-in advisory AI work record. Never used as an identity approval decision.
    ai: {
      type: new mongoose.Schema({
        state: { type: String, enum: ['queued','processing','completed','unavailable'] },
        consentVersion: String, consentAt: Date, attempts: Number,
        nextAttemptAt: Date, lease: String, leaseUntil: Date, finishedAt: Date,
        result: { version: String, recommendation: String, checks: mongoose.Schema.Types.Mixed }
      }, { _id: false }), default: undefined
    },
    submittedAt: {
      type: Date,
      default: Date.now
    },
    decidedAt: {
      type: Date,
      default: null
    },
    // the Admin API writes its decision here (reviewedAt / reviewedBy = the staff member)
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    decidedByAdminId: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

patientVerificationSchema.index({ patientUserId: 1, createdAt: -1 });
// Identical contract to Admin API. Audit legacy duplicates before building indexes.
patientVerificationSchema.index({ status: 1, 'ai.state': 1, 'ai.nextAttemptAt': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });
patientVerificationSchema.index({ status: 1, 'ai.state': 1, 'ai.leaseUntil': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });
patientVerificationSchema.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

const PatientVerification = mongoose.model(
  "PatientVerification",
  patientVerificationSchema,
  "patientverifications"
);

module.exports = PatientVerification;
