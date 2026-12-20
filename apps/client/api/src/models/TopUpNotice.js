const mongoose = require("mongoose");

const topUpNoticeSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
      index: true
    },
    providerUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    transferReference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: /^[A-Za-z0-9 _/-]{3,64}$/
    },
    // Shared-contract money rule (SCHEMA.md 4.17): integer PIASTRES, minimum 200 EGP = 20000 piastres, exactly
    // like the Admin API's bankTopupModel. provider.controller.js converts the EGP amount a provider types.
    amount: {
      type: Number,
      required: true,
      min: [20000, "amount is in piastres: at least 20000 (200 EGP)"],
      validate: {
        validator: Number.isInteger,
        message: "amount is an integer number of piastres"
      }
    },
    status: {
      type: String,
      enum: ["pending", "recorded", "rejected"],
      default: "pending",
      index: true
    },
    adminNote: {
      type: String,
      trim: true,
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

    // Shared-contract fields the Admin API writes on the same "banktopups" collection (SCHEMA.md 4.17). Declared
    // here so a Client save() does not strip them.
    rejectionReason: {
      type: String,
      trim: true,
      default: null
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    recordedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

topUpNoticeSchema.index({ providerId: 1, createdAt: -1 });

// Shared collection name (SCHEMA.md 4.17). The Admin API calls this collection "banktopups".
const TopUpNotice = mongoose.model("TopUpNotice", topUpNoticeSchema, "banktopups");

module.exports = TopUpNotice;
