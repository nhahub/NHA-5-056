// A provider's professional profile, one per User (SCHEMA.md 4.5). Created and edited by the Client API.
// The Admin API reviews it read-only and may set isApproved on application approval.
// Balance changes only through the ledger service, together with a ledger entry.

const mongoose = require('mongoose');

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

const providerProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    professionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Profession' }, // locked after the first service request
    fullName: { type: String, trim: true }, // required before the application is submitted (Client API rule)
    photoUrl: String, // opaque link from the Client API, never logged
    bio: { type: String, maxlength: 1000 },
    yearsOfExperience: { type: Number, min: 0, max: 60 },
    education: { type: [{ _id: false, degree: String, institution: String, year: Number }], default: undefined },
    certifications: { type: [{ _id: false, name: String, issuer: String, year: Number }], default: undefined },
    serviceArea: {
      governorates: { type: [String], default: undefined },
      radiusKm: Number,
    },
    availability: {
      weeklySlots: {
        type: [
          {
            _id: false,
            day: { type: Number, min: 0, max: 6 },
            from: { type: String, match: HH_MM },
            to: { type: String, match: HH_MM },
          },
        ],
        default: undefined,
      },
    },
    // [lng, lat]. No default: an empty array would break the 2dsphere index
    baseLocation: { coordinates: { type: [Number], default: undefined } },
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

providerProfileSchema.index({ userId: 1 }, { unique: true });
providerProfileSchema.index({ professionId: 1, isApproved: 1 });
providerProfileSchema.index({ 'baseLocation.coordinates': '2dsphere' });

module.exports = mongoose.model('ProviderProfile', providerProfileSchema, 'providerprofiles');
