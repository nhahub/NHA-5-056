const mongoose = require("mongoose");

// Provider offers on patient requests (SCHEMA.md 4.24, v3). Written ONLY by the Client API.
//   kind offer   : a provider's offer on a public request (or the acceptance of a direct request as it is)
//   kind counter : the chosen provider's counter-proposal on a direct request (other price / date / time)
// One row per provider and request (unique index): withdrawing and offering again reuses the row. When the patient
// accepts one offer, every other one becomes "closed" (the providers are notified). At most one offer per request
// can ever be accepted (partial unique index below + the conditional update in services/marketplace.service.js).
const OFFER_STATUSES = [
  "sent",
  "accepted",
  "rejected",
  "withdrawn",
  "locked",
  "closed"
];

const offerSchema = new mongoose.Schema(
  {
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PatientRequest",
      required: true,
      index: true
    },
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
    kind: {
      type: String,
      enum: ["offer", "counter"],
      default: "offer"
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    message: {
      type: String,
      trim: true,
      default: null
    },
    availableAt: {
      type: Date,
      required: true
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1
    },
    status: {
      type: String,
      enum: OFFER_STATUSES,
      default: "sent",
      index: true
    },
    withdrawnAt: {
      type: Date,
      default: null
    },
    acceptedAt: {
      type: Date,
      default: null
    },
    closedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

offerSchema.index({ requestId: 1, providerId: 1 }, { unique: true });
offerSchema.index({ providerUserId: 1, createdAt: -1 });
offerSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { status: "accepted" }, name: "one_accepted_offer_per_request" });

// Client-only collection (SCHEMA.md 4.19); the Admin API reads it since v3.
const Offer = mongoose.model("Offer", offerSchema, "offers");

module.exports = {
  Offer,
  OFFER_STATUSES
};
