// The service card (SCHEMA.md 4.13, states 5.5): what patients book. The Admin API creates it as a draft when an
// access is approved, and sets it to unpublished when the access is revoked; nothing else. The provider completes
// it (description, price, duration) and publishes it in the Client app, so those fields are declared here only to
// keep the shape the same in both APIs: the Admin API never writes them.

const mongoose = require('mongoose');
const { SERVICE_STATUSES, DELIVERY_MODES } = require('../constants');

const serviceSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
    serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', required: true },
    titleAr: { type: String, required: true, trim: true }, // copy of the catalog nameAr, locked
    titleEn: { type: String, required: true, trim: true }, // copy of the catalog nameEn, locked
    description: { type: String, trim: true, maxlength: 1000 }, // Client API
    price: { type: Number, min: 0.01 }, // Client API: EGP, inside the catalog priceReference when there is one
    durationMinutes: Number, // Client API: one of the catalog durationOptions
    deliveryMode: {
      type: String,
      enum: { values: DELIVERY_MODES, message: 'Invalid delivery mode' },
      required: true,
      default: 'home_visit',
    },
    status: {
      type: String,
      enum: { values: SERVICE_STATUSES, message: 'Invalid service card status' },
      required: true,
      default: 'draft',
    },
    publishedAt: Date, // Client API
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

serviceSchema.index({ serviceAccessId: 1 }, { unique: true }); // one card per access
serviceSchema.index({ providerId: 1, status: 1 });
serviceSchema.index({ catalogId: 1, status: 1 });

module.exports = mongoose.model('Service', serviceSchema, 'services');
