
const mongoose = require("mongoose");

const providerApplicationSchema = new mongoose.Schema(
  {
    providerId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "ProviderProfile",
  required: true
},

    // Shared-contract field (SCHEMA.md 4.6): the Admin API requires professionId once the application leaves
    // "draft", so the Client copies the profile's profession here on create/submit.
    professionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Profession",
      default: null
    },

    licenseNumber: {
      type: String,
      required: true,
      trim: true
    },

    licenseExpiry: {
      type: Date,
      required: true
    },

    status: {
      type: String,
      enum: [
        "draft",
        "submitted",
        "under_review",
        "interview_required",
        "approved",
        "rejected"
      ],
      default: "draft"
    },

    // Shared optimistic concurrency counter for evidence and staff review writes.
    reviewRevision: { type: Number, default: 0, min: 0 },
    submittedAt: {
      type: Date,
      default: null
    },

    decidedAt: {
      type: Date,
      default: null
    },

    decidedByAdminId: {
      type: String,
      default: null
    },

    decisionReason: {
      type: String,
      trim: true,
      default: null
    },

    // Shared-contract review trail (SCHEMA.md 4.6). The Admin API writes these on the same "providerapplications"
    // collection; they are declared here so a Client save() does not strip them.
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: null
    }
  },
  {
    timestamps: true
  }
);
providerApplicationSchema.index({
  providerId: 1,
  createdAt: -1
});

// Same constraint as the Admin API: ONE application per provider (SCHEMA.md 4.6). The Client therefore updates
// the existing application instead of inserting a second document (see providerApplication.service.js).
providerApplicationSchema.index({ providerId: 1 }, { unique: true });

const ProviderApplication = mongoose.model(
  "ProviderApplication",
  providerApplicationSchema,
  "providerapplications"
);

module.exports = ProviderApplication;
