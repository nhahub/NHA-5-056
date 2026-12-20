
const mongoose = require("mongoose");

const refreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    tokenHash: {
      type: String,
      required: true,
      select: false
    },

    expiresAt: {
      type: Date,
      required: true
    },

    // Additive field; legacy rows without it are intentionally not valid sliding sessions.
    idleExpiresAt: {
      type: Date,
      required: true
    },

    sessionVersion: { type: Number, default: 0, min: 0 },

    revokedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

refreshTokenSchema.index({ userId: 1, revokedAt: 1 });

// TTL Index
refreshTokenSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

const RefreshToken = mongoose.model(
  "RefreshToken",
  refreshTokenSchema,
  "refreshtokens"
);

module.exports = RefreshToken;
