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

const UserDocument = mongoose.model("UserDocument", userDocumentSchema, "User_Documents");

module.exports = {
  UserDocument,
  DOCUMENT_TYPES,
  DOCUMENT_STATUSES
};
