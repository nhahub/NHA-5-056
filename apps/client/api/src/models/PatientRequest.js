const mongoose = require("mongoose");

// Patient service requests (SCHEMA.md 4.23, v3). Written ONLY by the Client API; the Admin API reads them.
//   public: every eligible provider (approved for the service, covering the area, available) can send an offer
//   direct: one chosen provider (targetProviderId) accepts, declines or sends a counter-proposal
// The applicable minimum price is copied when the request is created (minPriceSnapshot), so an old request stays
// valid if the admin changes the service price later.
const REQUEST_TYPES = ["public", "direct"];
const REQUEST_MARKETPLACE_STATUSES = [
  "open",
  "assigned",
  "cancelled",
  "expired",
  "declined"
];

const patientRequestSchema = new mongoose.Schema(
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
    catalogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCatalog",
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: REQUEST_TYPES,
      default: "public"
    },
    targetProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      default: null
    },
    description: {
      type: String,
      required: true,
      trim: true
    },
    address: {
      governorate: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      buildingNumber: { type: String, trim: true },
      apartmentNumber: { type: String, trim: true },
      locationNotes: { type: String, trim: true }
    },
    coordinates: {
      type: new mongoose.Schema(
        {
          type: {
            type: String,
            enum: ["Point"]
          },
          coordinates: {
            type: [Number] // [lng, lat]
          }
        },
        { _id: false }
      ),
      default: undefined
    },
    preferredTime: {
      from: { type: Date, required: true },
      to: { type: Date, default: null }
    },
    budget: {
      type: Number,
      min: 0,
      default: null
    },
    minPriceSnapshot: { type: Number, min: 0, default: null },
    currency: { type: String, default: "EGP" },
    notes: { type: String, trim: true, maxlength: 1000, default: null },
    offersCount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: REQUEST_MARKETPLACE_STATUSES,
      default: "open",
      index: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true
    },
    timerReminder60For: Date,
    timerReminder30For: Date,
    timerRetryFor: Date,
    timerRetryAt: Date,
    cancellationReason: {
      type: String,
      trim: true,
      default: null
    },
    providerResponse: {
      action: { type: String, enum: ["accepted", "declined", "countered", null], default: null },
      at: { type: Date, default: null },
      reason: { type: String, trim: true, default: null }
    },
    assignedOfferId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
      default: null
    },
    assignedBookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      default: null
    },
    assignedAt: { type: Date, default: null }
  },
  {
    timestamps: true
  }
);

patientRequestSchema.index({ type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });
patientRequestSchema.index({ status: 1, expiresAt: 1, "address.governorate": 1 });
patientRequestSchema.index({ catalogId: 1, status: 1, createdAt: -1 });
patientRequestSchema.index({ targetProviderId: 1, status: 1, createdAt: -1 });
patientRequestSchema.index({ coordinates: "2dsphere" }, { sparse: true });

const PatientRequest = mongoose.model("PatientRequest", patientRequestSchema, "Patient_Requests");

module.exports = {
  PatientRequest,
  REQUEST_MARKETPLACE_STATUSES,
  REQUEST_TYPES
};
