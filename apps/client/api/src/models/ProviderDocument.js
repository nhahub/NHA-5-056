// Client-side writer for the SHARED `providerdocuments` collection (SCHEMA.md 4.7, v3).
//
// Contract: the Client API CREATES these rows (one per uploaded document of a provider application);
// the Admin API only decides them (`status`, `rejectionReason`, `reviewedAt`, `reviewedBy`). The field
// names, enums and indexes below are the contract and must stay identical to
// apps/admin/api/src/models/providerDocumentModel.js.
//
// v3: documentType is a v2 type OR a requirement key defined by the provider type / a catalog service.
// requirementKey is the exact key the provider uploaded for, expiresAt the document's expiry date.
//
// Idempotency / provenance: the bridge (services/providerDocument.service.js) writes each shared row with
// `_id` = the Client `User_Documents` `_id` of the version it came from. One Client version therefore maps
// to exactly one shared row, and a retry is a no-op instead of a duplicate.
const mongoose = require("mongoose");

// Shared enums (SCHEMA.md section 3) - copied verbatim from the Admin API's constants/schema.js.
const DOCUMENT_TYPES = [
  "national_id",
  "degree",
  "internship",
  "license",
  "syndicate_card",
  "bls",
  "experience",
  "certificate",
  "other"
];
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

const isDocumentType = (value) => DOCUMENT_TYPES.includes(value) || DOCUMENT_KEY_PATTERN.test(value);

const providerDocumentSchema = new mongoose.Schema(
  {
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderApplication",
      required: function () {
        return !this.serviceAccessId;
      }
    },
    serviceAccessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceAccess",
      default: null
    },
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true
    },
    documentType: { type: String, required: true, validate: { validator: isDocumentType, message: "Invalid document type" } },
    requirementKey: { type: String, match: DOCUMENT_KEY_PATTERN },
    version: { type: Number, default: 1, min: 1 },
    isActiveVersion: { type: Boolean, default: true },
    previousDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderDocument", default: null },
    userDocumentId: { type: mongoose.Schema.Types.ObjectId, default: null },
    expiresAt: { type: Date, default: null },
    fileUrl: { type: String, required: true, trim: true }, // opaque, never logged
    fileName: { type: String, required: true, trim: true },
    status: { type: String, enum: DOCUMENT_STATUSES, required: true, default: "pending" },
    rejectionReason: { type: String, trim: true, maxlength: 500, default: null },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null } // an Admin staff id; never written here
  },
  { timestamps: true }
);

// Same indexes as the Admin API on the shared "providerdocuments" collection (SCHEMA.md 4.7).
providerDocumentSchema.index({ applicationId: 1, documentType: 1 });
providerDocumentSchema.index({ serviceAccessId: 1, requirementKey: 1, isActiveVersion: 1 });
providerDocumentSchema.index({ providerId: 1 });

module.exports = mongoose.model("ProviderDocument", providerDocumentSchema, "providerdocuments");
module.exports.DOCUMENT_KEY_PATTERN = DOCUMENT_KEY_PATTERN;
