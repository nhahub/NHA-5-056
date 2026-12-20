const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      unique: true,
      index: true
    },
    patientUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    providerProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProviderProfile",
      required: true,
      index: true
    },
    stars: {
      type: Number,
      required: true,
      validate: Number.isInteger,
      min: 1,
      max: 5
    },
    visibility: { type: String, enum: ["published", "hidden", "rejected"], default: "published" },
    publishedAt: Date,
    moderatedAt: Date,
    moderationReason: String,
    moderationHistory: [{ actorId: mongoose.Schema.Types.ObjectId, previous: String, next: String, reason: String, at: Date }],
    comment: {
      type: String,
      trim: true,
      default: null
    }
  },
  {
    timestamps: true
  }
);

ratingSchema.index({ providerProfileId: 1, createdAt: -1 });
// "My reviews" (GET /api/patient/reviews): one patient's reviews, newest first
ratingSchema.index({ patientUserId: 1, createdAt: -1 });

// Shared with Admin moderation; missing visibility on legacy records means published.
const Rating = mongoose.model("Rating", ratingSchema, "ratings");

module.exports = Rating;
