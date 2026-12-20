// Patient service requests (SCHEMA.md 4.23, v3): written ONLY by the Client API (collection `Patient_Requests`).
// The Admin API reads them for the "Patient requests" pages and never writes them. `public` requests are matched
// with every eligible provider; `direct` requests go to one chosen provider (targetProviderId).
const mongoose = require('mongoose');
const { REQUEST_TYPES, REQUEST_STATUSES } = require('../constants');

const patientRequestSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile' },
    patientUserId: { type: mongoose.Schema.Types.ObjectId },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
    type: { type: String, enum: REQUEST_TYPES },
    targetProviderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
    description: String,
    address: {
      governorate: String,
      city: String,
      street: String,
      buildingNumber: String,
      apartmentNumber: String,
      locationNotes: String,
    },
    preferredTime: { from: Date, to: Date },
    budget: Number,
    minPriceSnapshot: Number,
    currency: String,
    status: { type: String, enum: REQUEST_STATUSES },
    offersCount: Number,
    expiresAt: Date,
    timerReminder60For: Date,
    timerReminder30For: Date,
    timerRetryFor: Date,
    timerRetryAt: Date,
    cancellationReason: String,
    providerResponse: { action: String, at: Date, reason: String },
    assignedOfferId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer' },
    assignedBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  },
  { timestamps: true, toJSON: { versionKey: false }, strict: true }
);

patientRequestSchema.index({ type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });
module.exports = mongoose.model('PatientRequest', patientRequestSchema, 'Patient_Requests');
