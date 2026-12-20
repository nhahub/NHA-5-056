const mongoose = require("mongoose");
const { VISIT_REVIEW_FLAGS } = require("../utils/visitReview");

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

const visitChallengeSchema = new mongoose.Schema(
  {
    challengeId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    // wrong codes against this challenge; it is dropped when the limit is reached
    failedAttempts: { type: Number, min: 0, default: 0 }
  },
  { _id: false }
);

const visitVerificationHistorySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ["start", "completion_requested", "completion_confirmed", "completion_disputed", "auto_completed", "dispute_resolved", "visit_completed", "visit_auto_closed", "problem_reported", "problem_report_resolved", "visit_review_completed"],
      required: true
    },
    method: {
      type: String,
      enum: ["qr", "manual", "admin_review", "provider_request", "patient_confirmation", "patient_report", "automatic_timeout", "provider_end_visit", "system_auto_close", "system_legacy_finalize"],
      required: true
    },
    verifiedAt: { type: Date, required: true },
    actorRole: { type: String, enum: ["patient", "provider", "admin", "system"], required: true },
    actorUserId: { type: mongoose.Schema.Types.ObjectId, default: null },
    reason: { type: String, trim: true, maxlength: 1000, default: null }
  },
  { _id: false }
);

const completionRequestSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["pending", "disputed", "resolved"], required: true },
    requestedAt: { type: Date, required: true },
    deadlineAt: { type: Date, required: true },
    providerUserId: { type: mongoose.Schema.Types.ObjectId, required: true },
    confirmedAt: { type: Date, default: null },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    disputedAt: { type: Date, default: null },
    disputedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    disputeReason: { type: String, trim: true, maxlength: 1000, default: null },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    resolution: { type: String, enum: ["approved", "rejected", null], default: null },
    resolutionReason: { type: String, trim: true, maxlength: 1000, default: null },
    completionMethod: { type: String, enum: ["patient_confirmation", "automatic_timeout", "admin_review", null], default: null }
  },
  { _id: false }
);

const visitReviewSchema = new mongoose.Schema(
  {
    reviewedAt: { type: Date, required: true },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    note: { type: String, trim: true, maxlength: 1000, required: true }
  },
  { _id: false }
);

const visitDisputeSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["open", "resolved"], required: true },
    reason: { type: String, trim: true, maxlength: 1000, required: true },
    reportedAt: { type: Date, required: true },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    resolution: { type: String, enum: ["resolve", "dismiss", null], default: null },
    resolutionReason: { type: String, trim: true, maxlength: 1000, default: null }
  },
  { _id: false }
);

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
    completionMethod: {
      type: String,
      enum: ["provider_end_visit", "system_auto_close", "system_legacy_finalize", null],
      default: null
    },
    visitStartedAt: { type: Date, default: null },
    visitEndedAt: { type: Date, default: null },
    actualVisitDurationSeconds: { type: Number, min: 0, default: null },
    visitDurationReviewRequired: { type: Boolean, default: false },
    visitDurationReviewReason: {
      type: String,
      enum: ["under_10_minutes", "over_twice_estimate", "auto_closed", null],
      default: null
    },
    // every reason the finished visit needs an admin look (never blocks completion)
    visitReviewFlags: { type: [{ type: String, enum: VISIT_REVIEW_FLAGS }], default: undefined },
    // admin-only: never sent with the booking to the patient or the provider
    visitReview: { type: visitReviewSchema, default: undefined, select: false },
    // the provider was reminded once that the visit is still running past twice its estimate
    visitOverrunNotifiedAt: { type: Date, default: null },
    visitStartChallenge: { type: visitChallengeSchema, default: undefined, select: false },
    visitVerificationHistory: { type: [visitVerificationHistorySchema], default: [] },
    completionRequest: { type: completionRequestSchema, default: undefined },
    visitDispute: { type: visitDisputeSchema, default: undefined },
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
bookingSchema.index({ "visitDispute.status": 1, "visitDispute.reportedAt": -1 });
// the visit watchdog reads running visits by start time
bookingSchema.index({ status: 1, visitStartedAt: 1 }, { partialFilterExpression: { status: "in_progress" }, name: "running_visits_by_start" });
// the admin list of finished visits waiting for review
bookingSchema.index({ "visitReview.reviewedAt": 1, completedAt: -1 }, { partialFilterExpression: { visitDurationReviewRequired: true }, name: "visits_awaiting_review" });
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
