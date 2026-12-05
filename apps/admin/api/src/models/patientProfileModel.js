// A patient's profile (SCHEMA.md 4.3), written by the Client API. The Admin API reads it and only sets
// identityStatus when it decides an identity verification (5.3). healthInfo is select:false and the Admin API must
// NEVER read it: no query in this API selects it.

const mongoose = require('mongoose');
const { GENDERS, IDENTITY_STATUSES } = require('../constants');
const { yearsSince } = require('../utils/time');

const healthInfoSchema = new mongoose.Schema(
  {
    conditions: { type: [String], default: undefined },
    allergies: { type: [String], default: undefined },
    medications: { type: [String], default: undefined },
    notes: String,
  },
  { _id: false }
);

const patientProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fullName: { type: String, trim: true, minlength: 2, maxlength: 80 }, // locked after identity is verified
    dateOfBirth: {
      type: Date,
      validate: { validator: (value) => !value || yearsSince(value) >= 16, message: 'The patient must be 16 or older' },
    },
    gender: { type: String, enum: { values: GENDERS, message: 'Invalid gender' } },
    location: {
      governorate: String,
      area: String,
      address: String, // the full address: the Admin API never returns it
      coordinates: {
        type: { type: String, enum: ['Point'] },
        coordinates: { type: [Number], default: undefined }, // [longitude, latitude]
      },
    },
    healthInfo: { type: healthInfoSchema, select: false },
    // Cache of the latest verification decision (SCHEMA.md 5.3)
    identityStatus: {
      type: String,
      enum: { values: IDENTITY_STATUSES, message: 'Invalid identity status' },
      required: true,
      default: 'none',
    },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

patientProfileSchema.index({ userId: 1 }, { unique: true });
patientProfileSchema.index({ identityStatus: 1, createdAt: -1 });

module.exports = mongoose.model('PatientProfile', patientProfileSchema, 'patientprofiles');
