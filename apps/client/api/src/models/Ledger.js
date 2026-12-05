const mongoose = require("mongoose");

const ledgerSchema = new mongoose.Schema(
  {
    providerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
      index: true
    },
    // Shared-contract enums (SCHEMA.md 4.16): the Admin API's finance pages and reports aggregate by this field,
    // so both APIs must use the same four values. The Client used to write "commission_deducted"/"topup_applied";
    // those rows would be invisible to the admin reports, so the write paths now use these values.
    type: {
      type: String,
      enum: ["welcome_credit", "top_up", "commission", "adjustment"],
      required: true,
      index: true
    },
    // Integer PIASTRES (SCHEMA.md 4.16). balance.service.js converts from the EGP amount the Client works with.
    amount: {
      type: Number,
      required: true,
      validate: [
        { validator: Number.isInteger, message: "amount is an integer number of piastres" },
        { validator: (value) => value !== 0, message: "amount cannot be 0" }
      ]
    },
    balanceAfter: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: "balanceAfter is an integer number of piastres" }
    },
    // Shared-contract fields (SCHEMA.md 4.16): the booking id, top-up id or transfer reference the entry belongs
    // to, plus the unique idempotency key that makes a retry harmless.
    reference: {
      type: String,
      default: null
    },
    idempotencyKey: {
      type: String,
      required: true
    },
    reason: {
      type: String,
      trim: true,
      default: null
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    meta: {
      type: new mongoose.Schema({ bookingPrice: Number, rate: Number }, { _id: false }),
      default: null
    },

    // Client-only extras kept for the existing provider ledger screen and API response shape.
    referenceType: {
      type: String,
      enum: ["booking", "topup_notice", "admin_adjustment"],
      default: null
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    note: {
      type: String,
      trim: true,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Append-only guarantee: block updates and deletes
ledgerSchema.pre("updateOne", function () {
  throw new Error("Ledger entries are strictly immutable (updates prohibited).");
});
ledgerSchema.pre("updateMany", function () {
  throw new Error("Ledger entries are strictly immutable (updates prohibited).");
});
ledgerSchema.pre("findOneAndUpdate", function () {
  throw new Error("Ledger entries are strictly immutable (updates prohibited).");
});
ledgerSchema.pre("deleteOne", function () {
  throw new Error("Ledger entries are strictly immutable (deletions prohibited).");
});
ledgerSchema.pre("deleteMany", function () {
  throw new Error("Ledger entries are strictly immutable (deletions prohibited).");
});
ledgerSchema.pre("findOneAndDelete", function () {
  throw new Error("Ledger entries are strictly immutable (deletions prohibited).");
});

ledgerSchema.index({ providerId: 1, createdAt: -1 });

// Same indexes as the Admin API on the shared "ledgerentries" collection (SCHEMA.md 4.16). The unique key is what
// makes a repeated commission or top-up write a no-op instead of a second entry.
ledgerSchema.index({ idempotencyKey: 1 }, { unique: true });
ledgerSchema.index({ type: 1, createdAt: -1 });

// Shared collection name (SCHEMA.md 4.16).
const Ledger = mongoose.model("Ledger", ledgerSchema, "ledgerentries");

module.exports = Ledger;
