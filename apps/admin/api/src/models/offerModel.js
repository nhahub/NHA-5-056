// Provider offers on patient requests (SCHEMA.md 4.24, v3): written ONLY by the Client API (collection `offers`).
// The Admin API reads them on the request details page. kind = counter: the chosen provider's counter-proposal on a
// direct request.
const mongoose = require('mongoose');
const { OFFER_KINDS, OFFER_STATUSES } = require('../constants');

const offerSchema = new mongoose.Schema(
  {
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientRequest' },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
    kind: { type: String, enum: OFFER_KINDS },
    price: Number,
    message: String,
    availableAt: Date,
    durationMinutes: Number,
    status: { type: String, enum: OFFER_STATUSES },
    acceptedAt: Date,
    withdrawnAt: Date,
    closedAt: Date,
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

module.exports = mongoose.model('Offer', offerSchema, 'offers');
