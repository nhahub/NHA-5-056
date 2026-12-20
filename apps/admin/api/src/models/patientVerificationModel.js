// One identity submission of a patient (SCHEMA.md 4.4): a photo of the national ID and a selfie, uploaded in the
// Client app. An admin approves or rejects it; after a rejection the patient can submit again (a new row).
// Only ONE pending submission per patient (partial unique index).
// Where the photos are: the Client API writes the R2 object keys (idDocumentKey, selfieKey) and the User_Documents ids
// of the two uploads; old rows hold opaque URLs (idDocumentUrl, selfieUrl). The Admin API turns a key into a
// short-lived presigned GET URL when a staff member opens the submission (services/patientVerificationService.js).
// Keys and URLs are never logged.

const mongoose = require('mongoose');
const { VERIFICATION_STATUSES } = require('../constants');

const patientVerificationSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // written by the Client API: the R2 object keys of the two photos, and their User_Documents rows
    idDocumentKey: { type: String, trim: true },
    selfieKey: { type: String, trim: true },
    idDocumentId: { type: mongoose.Schema.Types.ObjectId },
    selfieDocumentId: { type: mongoose.Schema.Types.ObjectId },
    // older submissions: opaque URLs
    idDocumentUrl: { type: String }, // photo of the national ID
    selfieUrl: { type: String },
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
    // What the AI read from the ID photos at submission (written by the Client API, same field names).
    // Never the full national ID: its last 4 digits, and how many other accounts uploaded the same number.
    cardRead: {
      birthDate: { type: Date, default: undefined },
      gender: { type: String, enum: ['male', 'female'], default: undefined },
      nationalIdLast4: { type: String, match: /^\d{4}$/, default: undefined },
      cardExpiresAt: { type: Date, default: undefined },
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
    submittedAt: Date,
    status: {
      type: String,
      enum: { values: VERIFICATION_STATUSES, message: 'Invalid verification status' },
      required: true,
      default: 'pending',
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

patientVerificationSchema.index({ patientId: 1, createdAt: -1 });
patientVerificationSchema.index({ status: 1, createdAt: 1 }); // the review queue, oldest first
patientVerificationSchema.index({ status: 1, 'ai.state': 1, 'ai.nextAttemptAt': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });
patientVerificationSchema.index({ status: 1, 'ai.state': 1, 'ai.leaseUntil': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });
patientVerificationSchema.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

// SCHEMA.md: rejectionReason (5 to 500 characters) is required when rejected and forbidden otherwise
patientVerificationSchema.pre('validate', function () {
  if (this.status === 'rejected' && !(this.rejectionReason && this.rejectionReason.length >= 5)) {
    this.invalidate('rejectionReason', 'rejectionReason (5 to 500 characters) is required when the status is rejected');
  }
  if (this.status !== 'rejected' && this.rejectionReason) {
    this.invalidate('rejectionReason', 'rejectionReason is only allowed when the status is rejected');
  }
});

module.exports = mongoose.model('PatientVerification', patientVerificationSchema, 'patientverifications');
