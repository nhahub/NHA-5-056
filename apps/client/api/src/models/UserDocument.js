const mongoose = require("mongoose");
const { ALL_DOCUMENT_TYPES } = require("../config/documentRequirements");

// v3: provider types and catalog services define their own document keys, so any key with this shape is valid
const DOCUMENT_TYPES = ALL_DOCUMENT_TYPES;
const DOCUMENT_KEY_PATTERN = /^[a-z0-9][a-z0-9_]{1,59}$/;
const DOCUMENT_STATUSES = [
  "pending",
  "pending_review",
  "accepted",
  "approved",
  "rejected",
  "replacement_required",
  "resubmitted_pending_review"
];

const userDocumentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },

    serviceAccessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceAccess",
      default: null,
      index: true
    },

    serviceCatalogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCatalog",
      default: null,
      index: true
    },

    documentType: {
      type: String,
      required: true,
      validate: {
        validator: (value) => DOCUMENT_TYPES.includes(value) || DOCUMENT_KEY_PATTERN.test(value),
        message: "Invalid document type"
      },
      index: true
    },

    originalFileName: {
      type: String,
      required: true,
      trim: true
    },

    storedFileName: {
      type: String,
      required: true,
      trim: true
    },

    mimeType: {
      type: String,
      required: true,
      trim: true
    },

    fileSize: {
      type: Number,
      required: true,
      min: 0
    },

    storageKey: {
      type: String,
      required: function () {
        return !this.fileUrl;
      },
      trim: true
    },

    // Where the bytes live: "local" (legacy disk upload) or "r2" (Cloudflare R2 object storage). Selects
    // the right download/delete strategy without changing the legacy field meaning.
    storageProvider: {
      type: String,
      enum: ["local", "r2"],
      default: "local"
    },

    // Server-owned identity evidence. Historical uploads intentionally have no marker.
    evidenceSha256: { type: String, match: /^[a-f0-9]{64}$/ },
    identityPreflight: {
      quality: { type: String, enum: ["pass", "review", "unavailable", "not_checked"], default: undefined },
      ocr: { type: String, enum: ["pass", "review", "unavailable", "not_checked"], default: undefined },
      assessedAt: { type: Date, default: undefined }
    },
    // What the AI read from a national ID photo (utils/cardRead.js). Never the full number:
    // its last 4 digits and a keyed hash only. Shown to the patient to confirm and to staff.
    cardRead: {
      birthDate: { type: Date, default: undefined },
      gender: { type: String, enum: ["male", "female"], default: undefined },
      nationalIdLast4: { type: String, match: /^\d{4}$/, default: undefined },
      nationalIdHash: { type: String, match: /^[a-f0-9]{64}$/, default: undefined },
      cardExpiresAt: { type: Date, default: undefined },
      readAt: { type: Date, default: undefined }
    },
    // Patient selfie: the automatic face check against the ID photos it was compared with (verification-ai/gate.js).
    // Bound to those photos and to the name and birth date at the time; a change means it is checked again.
    identityCheck: {
      type: new mongoose.Schema({
        version: String,
        checks: mongoose.Schema.Types.Mixed,
        recommendation: { type: String, enum: ["manual_review", "additional_review", "prechecks_passed"] },
        outcome: { type: String, enum: ["passed", "flagged"] },
        frontSha: String,
        backSha: { type: String, default: null },
        fullName: String,
        birthDate: { type: String, default: null },
        assessedAt: Date
      }, { _id: false }),
      default: undefined
    },
    // Provider document: what the automatic check found before it was accepted (verification-ai/gate.js).
    documentCheck: {
      type: new mongoose.Schema({
        quality: { type: String, enum: ["pass", "review", "unavailable", "not_checked"] },
        ocr: { type: String, enum: ["pass", "review", "unavailable", "not_checked"] },
        nameMatch: { type: String, enum: ["pass", "review", "not_checked"] },
        matchedType: { type: String, default: null },
        documentNumberRead: Boolean,
        expiresAtRead: Date,
        assessedAt: Date
      }, { _id: false }),
      default: undefined
    },
    // Capture-session provenance, not an assertion of liveness. Never client supplied.
    captureSessionId: { type: String, match: /^[a-f0-9]{32}$/ },
    captureConsentAt: { type: Date },

    // v3: expiry date of the document when its requirement asks for one
    expiresAt: {
      type: Date,
      default: null
    },
    fileUrl: {
      type: String,
      default: null,
      trim: true
    },

    status: {
      type: String,
      enum: DOCUMENT_STATUSES,
      default: "pending_review",
      index: true
    },

    rejectionReason: {
      type: String,
      trim: true,
      default: null
    },

    // Indicates whether this document is the active/current record in review
    isActiveVersion: {
      type: Boolean,
      default: true,
      index: true
    },

    // Version number for this documentType under this user
    version: {
      type: Number,
      default: 1
    },

    // Pointer to previous superseded document record if replaced
    previousDocumentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserDocument",
      default: null
    },

    uploadedAt: {
      type: Date,
      default: Date.now
    },

    reviewedAt: {
      type: Date,
      default: null
    },

    reviewedBy: {
      type: String, // Admin identifier or service reference
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Indexes:
// 1. Efficient lookup of active documents per user
userDocumentSchema.index({ userId: 1, documentType: 1, isActiveVersion: 1 });
// 1b. Efficient lookup of active service-application-scoped documents
userDocumentSchema.index({ userId: 1, serviceAccessId: 1, documentType: 1, isActiveVersion: 1 });
userDocumentSchema.index({ userId: 1, serviceCatalogId: 1, documentType: 1, isActiveVersion: 1 });
// 2. Timeline lookup
userDocumentSchema.index({ userId: 1, uploadedAt: -1 });
// Expiry reminders (services/documentExpiryReminders.service.js): only documents that have a date.
userDocumentSchema.index({ expiresAt: 1 }, { partialFilterExpression: { expiresAt: { $type: "date" } } });
userDocumentSchema.index({ "cardRead.cardExpiresAt": 1 }, { partialFilterExpression: { "cardRead.cardExpiresAt": { $type: "date" } } });
// Same national ID on another account (only documents that have a hash).
userDocumentSchema.index({ "cardRead.nationalIdHash": 1 }, { partialFilterExpression: { "cardRead.nationalIdHash": { $type: "string" } } });

const UserDocument = mongoose.model("UserDocument", userDocumentSchema, "User_Documents");

module.exports = {
  UserDocument,
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES
};
