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

const PatientVerification = mongoose.model(
  "PatientVerification",
  patientVerificationSchema,
  "patientverifications"
);

module.exports = PatientVerification;
