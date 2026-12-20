// One file a provider attached to an application (SCHEMA.md 4.7). Each document is reviewed on its own.
// A rejected document does not change the application: the provider uploads a NEW row of the same type,
// and the old rejected rows stay as history. The file itself lives outside the database (fileUrl is opaque).
// v3: documentType is a v2 type OR a requirement key defined by the provider type / a catalog service;
// requirementKey is the exact key the provider uploaded for (the Client API writes it), expiresAt its expiry date.
const mongoose = require('mongoose');
const { DOCUMENT_TYPES, DOCUMENT_KEY_PATTERN, DOCUMENT_STATUSES } = require('../constants');

const isDocumentType = (value) => DOCUMENT_TYPES.includes(value) || DOCUMENT_KEY_PATTERN.test(value);

const providerDocumentSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderApplication',
      required: function () {
        return !this.serviceAccessId;
      },
    },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', default: null },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    documentType: {
      type: String,
      required: true,
      validate: { validator: isDocumentType, message: 'Invalid document type' },
    },
    requirementKey: { type: String, match: DOCUMENT_KEY_PATTERN },
    version: { type: Number, default: 1, min: 1 },
    isActiveVersion: { type: Boolean, default: true },
    previousDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderDocument', default: null },
    userDocumentId: { type: mongoose.Schema.Types.ObjectId, default: null },
    expiresAt: Date,
    fileUrl: { type: String, required: true }, // opaque, never logged
    fileName: { type: String, required: true },
    status: {
      type: String,
      enum: { values: DOCUMENT_STATUSES, message: 'Invalid document status' },
      required: true,
      default: 'pending',
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    reviewedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

providerDocumentSchema.index({ applicationId: 1, documentType: 1 });
providerDocumentSchema.index({ serviceAccessId: 1, requirementKey: 1, isActiveVersion: 1 });
providerDocumentSchema.index({ providerId: 1 });

// SCHEMA.md: rejectionReason (5 to 500 characters) is required when rejected and forbidden otherwise
providerDocumentSchema.pre('validate', function () {
  const isRejected = this.status === 'rejected' || this.status === 'replacement_required';
  if (isRejected && !(this.rejectionReason && this.rejectionReason.length >= 5)) {
    this.invalidate('rejectionReason', 'rejectionReason (5 to 500 characters) is required when the status is rejected');
  }
  if (!isRejected && this.rejectionReason) {
    this.invalidate('rejectionReason', 'rejectionReason is only allowed when the status is rejected');
  }
});

module.exports = mongoose.model('ProviderDocument', providerDocumentSchema, 'providerdocuments');
