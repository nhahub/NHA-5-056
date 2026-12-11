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
