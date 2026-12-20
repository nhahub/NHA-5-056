// A booking (SCHEMA.md 4.14, states 5.7). READ ONLY IN THE ADMIN API: the Client API creates and moves it; the
// admin only follows it (no cancel, no refund: the cancellation rules are still undecided). Prices are EGP.
// The address is select:false here, so no Admin query returns it by accident (privacy: the admin does not need it).

const mongoose = require('mongoose');
const { BOOKING_SOURCES, BOOKING_STATUSES, DELIVERY_MODES, PAYMENT_METHODS, PAYMENT_STATUSES, CANCELLED_BY } = require('../constants');

const enumOf = (values, name) => ({ values, message: `Invalid ${name}` });

const bookingSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    source: { type: String, enum: enumOf(BOOKING_SOURCES, 'booking source'), required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' }, // when source is service
    requestId: mongoose.Schema.Types.ObjectId, // when source is request (servicerequests: Client API only)
    offerId: mongoose.Schema.Types.ObjectId, // when it comes from an accepted offer (offers: Client API only)
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
    deliveryMode: { type: String, enum: enumOf(DELIVERY_MODES, 'delivery mode'), required: true },
    price: { type: Number, required: true }, // EGP snapshot at booking time
    address: { type: String, required: true, select: false }, // never returned by the Admin API
    scheduledAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true },
    status: { type: String, enum: enumOf(BOOKING_STATUSES, 'booking status'), required: true },
    paymentMethod: { type: String, enum: enumOf(PAYMENT_METHODS, 'payment method'), required: true },
    paymentStatus: { type: String, enum: enumOf(PAYMENT_STATUSES, 'payment status'), required: true },
    cancelledBy: { type: String, enum: enumOf(CANCELLED_BY, 'cancelledBy') },
    cancelReason: String, // legacy Admin field
    cancellationReason: String, // current Client field
    cancelledAt: Date,
    rejectionReason: String, // set when the provider rejects
    proposedScheduledAt: Date, // an open time proposal
    proposalExpiresAt: Date,
    reminderOneSentAt: Date,
    reminderTwoSentAt: Date,
    completedAt: Date, // set when the status becomes completed
    completionMethod: String,
    visitStartedAt: Date,
    visitEndedAt: Date,
    actualVisitDurationSeconds: Number,
    visitDurationReviewRequired: Boolean,
    visitDurationReviewReason: String,
    visitReviewFlags: [String],
    visitReview: {
      reviewedAt: Date,
      reviewedBy: mongoose.Schema.Types.ObjectId,
      note: String,
    },
    visitOverrunNotifiedAt: Date,
    visitStartChallenge: { type: mongoose.Schema.Types.Mixed, select: false },
    visitVerificationHistory: [{
      action: String,
      method: String,
      verifiedAt: Date,
      actorRole: String,
      actorUserId: mongoose.Schema.Types.ObjectId,
      reason: String,
    }],
    completionRequest: {
      status: String,
      requestedAt: Date,
      deadlineAt: Date,
      providerUserId: mongoose.Schema.Types.ObjectId,
      confirmedAt: Date,
      confirmedBy: mongoose.Schema.Types.ObjectId,
      disputedAt: Date,
      disputedBy: mongoose.Schema.Types.ObjectId,
      disputeReason: String,
      resolvedAt: Date,
      resolvedBy: mongoose.Schema.Types.ObjectId,
      resolution: String,
      resolutionReason: String,
      completionMethod: String,
    },
    visitDispute: {
      status: String,
      reason: String,
      reportedAt: Date,
      reportedBy: mongoose.Schema.Types.ObjectId,
      resolvedAt: Date,
      resolvedBy: mongoose.Schema.Types.ObjectId,
      resolution: String,
      resolutionReason: String,
    },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

bookingSchema.index({ status: 1, scheduledAt: -1 });
bookingSchema.index({ providerId: 1, scheduledAt: -1 });
bookingSchema.index({ patientId: 1, scheduledAt: -1 });
bookingSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Booking', bookingSchema, 'bookings');
