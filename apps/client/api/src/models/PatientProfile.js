const mongoose = require("mongoose");
const { CARE_NEED_CODES, MOBILITY_LEVELS, LANGUAGES } = require("../config/patientCare");

// The patient's medical information. Private: never selected unless asked for (`+healthInfo`), returned only to the
// patient, to an admin with the medical permission, and (when the patient allows it) to a provider on an active
// booking with them. Everything here is what the patient wrote, until an admin reviews it (`review`); a later edit
// changes the content digest, so a review never vouches for words it did not see.
const healthInfoSchema = new mongoose.Schema(
  {
    careNeeds: { type: [{ type: String, enum: CARE_NEED_CODES }], default: undefined },
    conditions: { type: [{ type: String, trim: true }], default: undefined },
    chronicDiseases: { type: [{ type: String, trim: true }], default: undefined },
    currentProblems: { type: String, trim: true },
    specialCareNeeds: { type: String, trim: true },
    surgeries: { type: [{ type: String, trim: true }], default: undefined },
    allergies: { type: [{ type: String, trim: true }], default: undefined },
    medications: { type: [{ type: String, trim: true }], default: undefined },
    mobility: {
      level: { type: String, enum: MOBILITY_LEVELS },
      notes: { type: String, trim: true }
    },
    notes: { type: String, trim: true },
    // Lists the patient answered with "none", so an empty list still counts as answered
    none: {
      allergies: Boolean,
      medications: Boolean,
      chronicDiseases: Boolean,
      surgeries: Boolean
    },
    // Providers on an active booking may read the care-relevant part (default on; the patient can turn it off)
    shareWithProviders: { type: Boolean, default: true },
    updatedAt: Date,
    // Written by the Admin API when a medically qualified admin reviews the information
    review: {
      digest: String,
      at: Date,
      byStaffId: mongoose.Schema.Types.ObjectId,
      byName: String,
      note: String
    }
  },
  { _id: false }
);

const patientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    fullName: {
      type: String,
      required: true,
      trim: true
    },

    // The name the patient goes by on the site (greetings, menus). Free to change at any time; fullName stays the
    // verified name, as on the ID card, for providers, bookings and staff.
    displayName: { type: String, trim: true, maxlength: 80 },

    dateOfBirth: {
      type: Date
    },

    gender: {
      type: String,
      enum: ["male", "female"]
    },

    // Profile picture in Cloudflare R2: the key stays on the server; photoUrl is the app route that serves it
    photoKey: { type: String, select: false },
    photoUrl: { type: String },

    preferredLanguage: { type: String, enum: LANGUAGES },

    location: {
      governorate: {
        type: String,
        trim: true
      },

      // The area inside the governorate. `city` is what the Client wrote first; `area` is what the Admin reads.
      // Both are written together.
      city: {
        type: String,
        trim: true
      },

      area: {
        type: String,
        trim: true
      },

      // One line for display, built from the parts below when they are given
      address: {
        type: String,
        trim: true
      },

      street: { type: String, trim: true },
      building: { type: String, trim: true },
      floor: { type: String, trim: true },
      apartment: { type: String, trim: true },
      landmark: { type: String, trim: true },

      coordinates: {
        type: { type: String, enum: ["Point"] },
        coordinates: { type: [Number], default: undefined } // [longitude, latitude]
      }
    },

    emergencyContact: {
      name: { type: String, trim: true },
      relation: { type: String, trim: true },
      phone: { type: String, trim: true }
    },

    healthInfo: { type: healthInfoSchema, select: false },

    // Serializes identity mutations and decisions across both APIs.
    verificationRevision: { type: Number, default: 0 },
    // Selfies refused because the face did not match the ID (verification-ai/gate.js). After a few honest tries the
    // selfie goes to staff flagged instead of being refused again. Reset by a matching selfie.
    identityFaceMisses: { type: Number, min: 0, default: 0, select: false },
    activeVisitBookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", default: null, select: false },
    identityStatus: {
      type: String,
      enum: ["none", "pending", "verified", "rejected"],
      default: "none"
    }
  },
  {
    timestamps: true
  }
);

const PatientProfile = mongoose.model(
  "PatientProfile",
  patientProfileSchema,
  "patientprofiles"
);

module.exports = PatientProfile;
