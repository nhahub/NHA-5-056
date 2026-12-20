// A patient's profile (SCHEMA.md 4.3), written by the Client API. The Admin API reads it and writes only two
// things: identityStatus when it decides an identity verification (5.3), and healthInfo.review when a medical admin
// vouches for the medical information. healthInfo is select:false: only the medical endpoints select it (staff with
// the 'medical' permission, every read audited); the patient list and detail never load its content.

const mongoose = require('mongoose');
const { GENDERS, IDENTITY_STATUSES } = require('../constants');
const { yearsSince } = require('../utils/time');

// The patient's medical information, written by the Client app (same shape as its PatientProfile model). Read only
// by staff with the medical permission (each read is audited); the Admin writes nothing here but `review`.
const healthInfoSchema = new mongoose.Schema(
  {
    careNeeds: { type: [String], default: undefined },
    conditions: { type: [String], default: undefined },
    chronicDiseases: { type: [String], default: undefined },
    currentProblems: String,
    specialCareNeeds: String,
    surgeries: { type: [String], default: undefined },
    allergies: { type: [String], default: undefined },
    medications: { type: [String], default: undefined },
    mobility: { level: String, notes: String },
    notes: String,
    none: { allergies: Boolean, medications: Boolean, chronicDiseases: Boolean, surgeries: Boolean },
    shareWithProviders: Boolean,
    updatedAt: Date,
    // a medically qualified admin vouched for this exact content (digest of it); a later edit outdates it
    review: {
      digest: String,
      at: Date,
      byStaffId: mongoose.Schema.Types.ObjectId,
      byName: String,
      note: String,
    },
  },
  { _id: false }
);

const patientProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    fullName: { type: String, trim: true, minlength: 2, maxlength: 80 }, // locked after identity is verified
    displayName: { type: String, trim: true, maxlength: 80 }, // what the patient goes by on the site (free to change)
    dateOfBirth: {
      type: Date,
      validate: { validator: (value) => !value || yearsSince(value) >= 16, message: 'The patient must be 16 or older' },
    },
    gender: { type: String, enum: { values: GENDERS, message: 'Invalid gender' } },
    photoKey: { type: String, select: false }, // the profile picture in R2 (uploaded by the Client API)
    photoUrl: String,
    preferredLanguage: String,
    location: {
      governorate: String,
      area: String,
      city: String, // the Client writes the area here too
      address: String, // the full address: the Admin API never returns it
      street: String,
      building: String,
      floor: String,
      apartment: String,
      landmark: String,
      coordinates: {
        type: { type: String, enum: ['Point'] },
        coordinates: { type: [Number], default: undefined }, // [longitude, latitude]
      },
    },
    emergencyContact: { name: String, relation: String, phone: String },
    healthInfo: { type: healthInfoSchema, select: false },
    // Cache of the latest verification decision (SCHEMA.md 5.3)
    // Serializes identity mutations and decisions across both APIs.
    verificationRevision: { type: Number, default: 0 },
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
