// A provider's professional profile, one per User (SCHEMA.md 4.5). Created and edited by the Client API.
// The Admin API reviews it read-only and may set isApproved on application approval.
// Balance changes only through the ledger service, together with a ledger entry.

const mongoose = require('mongoose');

const providerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    professionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Profession' }, // locked after the first service request
    fullName: { type: String, trim: true }, // required before the application is submitted (Client API rule)
    photoUrl: String, // opaque link from the Client API, never logged
    bio: { type: String, maxlength: 1000 },
    yearsOfExperience: { type: Number, min: 0, max: 60 },
    education: { type: [{ _id: false, degree: String, institution: String, year: Number, graduationYear: Number }], default: undefined },
    certifications: { type: [{ _id: false, name: String, issuer: String, year: Number, certificateUrl: String }], default: undefined },
    // Both historical Admin objects and Client arrays must hydrate without coercion.
    // Admin reviews these fields read-only; Client owns professional-profile writes.
    serviceArea: mongoose.Schema.Types.Mixed,
    availability: mongoose.Schema.Types.Mixed,
    // [lng, lat]. No default: an empty array would break the 2dsphere index
    baseLocation: { coordinates: { type: [Number], default: undefined } },
    // Serialize general document drafts/submission even before an application exists.
    documentRevision: { type: Number, default: 0, min: 0, select: false },
    isApproved: { type: Boolean, required: true, default: false }, // set by the Admin API on approval
    ratingAvg: { type: Number, min: 0, max: 5, default: null }, // empty while ratingCount is 0
    ratingCount: { type: Number, required: true, default: 0 },
    // PIASTRES (1 EGP = 100). In the Admin API ONLY postLedgerEntry (services/ledgerService.js) changes it, inside a transaction
    // together with a ledger entry (SCHEMA.md section 6).
    balance: {
      type: Number,
      required: true,
      default: 0,
      validate: { validator: Number.isInteger, message: 'balance is an integer number of piastres' },
    },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// Stable ordering for public discovery (including large candidate sets).
providerProfileSchema.index({ isApproved: 1, ratingAvg: -1, ratingCount: -1, yearsOfExperience: -1, _id: 1 });
providerProfileSchema.index({ isApproved: 1, yearsOfExperience: -1, ratingAvg: -1, _id: 1 });
providerProfileSchema.index({ isApproved: 1, ratingCount: -1, ratingAvg: -1, _id: 1 });
providerProfileSchema.index({ userId: 1 }, { unique: true });
providerProfileSchema.index({ professionId: 1, isApproved: 1 });
providerProfileSchema.index({ 'baseLocation.coordinates': '2dsphere' });

module.exports = mongoose.model('ProviderProfile', providerProfileSchema, 'providerprofiles');
