const mongoose = require("mongoose");

const BOOKING_STATUSES = [
  "pending_provider",
  "pending_payment",
  "confirmed",
  "upcoming",
  "provider_on_the_way",
  "arrived",
  "in_progress",
  "completed",
  "provider_rejected",
  "cancelled"
];

const bookingSchema = new mongoose.Schema(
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
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: false, // v3 bookings come from requests (no provider card)
      index: true
    },
    catalogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ServiceCatalog",
      default: null
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true
    },
    durationMinutes: {
      type: Number,
      required: true,
      min: 1
    },
    address: {
      governorate: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      buildingNumber: { type: String, trim: true },
      apartmentNumber: { type: String, trim: true },
      locationNotes: { type: String, trim: true }
    },
    patientNotes: {
      type: String,
      trim: true,
      default: null
    },
    // Financial and rate snapshots
    priceSnapshot: {
      type: Number,
      required: true,
      min: 0
    },
    currencySnapshot: {
      type: String,
      default: "EGP",
      trim: true
    },
    commissionRateSnapshot: {
      type: Number,
      default: null // Copied from ProviderBalance on provider accept
    },
    commissionAmountSnapshot: {
      type: Number,
      default: null
    },
    // Shared-contract mirrors (SCHEMA.md 4.14): same names and values the Admin API reads on "bookings".
    // They are written next to the Client's own snapshot fields so the Admin reports keep working.
    price: {
      type: Number,
      default: null // EGP, same value as priceSnapshot
    },
    source: {
      type: String,
      enum: ["service", "request", "direct", null],
      default: null
    },
    deliveryMode: {
      type: String,
      enum: ["home_visit", null],
      default: null
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "visa_simulation", null],
      default: null
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid_cash", "paid_simulation", "refunded_simulation"],
      default: "unpaid"
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "pending_provider",
      index: true
    },
    bookingType: {
      type: String,
      enum: ["direct", "from_offer", "direct_request"],
      default: "direct"
    },
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Offer",
      default: null
    },
    requestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PatientRequest",
      default: null
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: null
    },
    cancelledBy: {
      type: String,
      enum: ["patient", "provider", "admin", "system", null],
      default: null
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: null
    },
    cancelledAt: {
      type: Date,
      default: null
    },
    completedAt: {
      type: Date,
      default: null
    },
    ratingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Rating",
      default: null
    },
    timeProposalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TimeProposal",
      default: null
    },
    // Status transition history (M1.5: state machine tracking)
    // Chat send transactions write this field to serialize with every booking status update.
    paymentAttemptVersion: { type: Number, default: 0, select: false },
    chatWriteVersion: { type: Number, default: 0, select: false },
    statusHistory: [
      {
        from: { type: String, required: true },
        to: { type: String, required: true },
        actor: { type: String, enum: ["patient", "provider", "system"], required: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
        timestamp: { type: Date, required: true, default: Date.now }
      }
    ]
  },
  {
    timestamps: true
  }
);

bookingSchema.index({ providerId: 1, scheduledAt: 1, status: 1 });
bookingSchema.index({ patientUserId: 1, createdAt: -1 });
bookingSchema.index({ providerUserId: 1, createdAt: -1 });
// v3: a request can become ONE booking only (two acceptances at the same time cannot both win)
bookingSchema.index(
  { requestId: 1 },
  { unique: true, partialFilterExpression: { requestId: { $type: "objectId" } }, name: "one_booking_per_request" }
);

// Shared collection name (SCHEMA.md 4.14).
const Booking = mongoose.model("Booking", bookingSchema, "bookings");

module.exports = {
  Booking,
  BOOKING_STATUSES
};
