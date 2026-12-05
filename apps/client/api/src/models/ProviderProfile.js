
const mongoose = require("mongoose");

const providerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true
    },

    professionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Profession",
      required: true
    },

    fullName: {
      type: String,
      required: true,
      trim: true
    },

    photoUrl: {
      type: String,
      default: null
    },

    // R2 object key of the photo (never sent to clients; photoUrl is the public link that serves it).
    photoKey: {
      type: String,
      default: null,
      select: false
    },

    bio: {
      type: String,
      trim: true
    },

    yearsOfExperience: {
      type: Number,
      min: 0,
      default: 0
    },

    education: [{
      degree: String,
      institution: String,
      graduationYear: Number
    }],

    certifications: [{
      name: String,
      issuer: String,
      certificateUrl: String
    }],

    serviceArea: [{
      governorate: String,
      city: String
    }],

    availability: [{
      day: {
        type: String,
        enum: [
          "saturday",
          "sunday",
          "monday",
          "tuesday",
          "wednesday",
          "thursday",
          "friday"
        ]
      },
      startTime: String,
      endTime: String
    }],

    baseLocation: {
      type: new mongoose.Schema(
        {
          type: {
            type: String,
            enum: ["Point"]
          },
          coordinates: {
            type: [Number]
          }
        },
        { _id: false }
      ),
      default: undefined
    },

    // v3: "accepting new requests" switch. Off = no new patient requests are matched to this provider
    isAvailable: {
      type: Boolean,
      default: true
    },
    isApproved: {
      type: Boolean,
      default: false
    },

    ratingAvg: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },

    ratingCount: {
      type: Number,
      default: 0,
      min: 0
    },

    simulationFinanceVersion: { type: Number, default: 0, select: false },
    balance: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

// Geospatial index
providerProfileSchema.index({
  baseLocation: "2dsphere"
}, {
  sparse: true
});

const ProviderProfile = mongoose.model(
  "ProviderProfile",
  providerProfileSchema,
  "providerprofiles"
);

module.exports = ProviderProfile;
