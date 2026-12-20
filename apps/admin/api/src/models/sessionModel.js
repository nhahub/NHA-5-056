// Login sessions: one document per logged-in device (ADR-028 calls it a refresh token "family").
// The access token points at the session (sid + gen). The refresh token cookie is matched by its hash.
// Revoking the session (logout, logout-all, new password, deactivation, stolen token) stops both tokens at once.

const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
    ip: String,
    userAgent: String,
    // Only SHA-256 hashes of refresh tokens are stored, never the tokens themselves
    tokenHash: { type: String, select: false, index: true }, // the refresh token that works now
    previousTokenHash: { type: String, select: false, index: true }, // the one it replaced: seeing it again = stolen
    generation: { type: Number, default: 1 }, // +1 on every refresh. The access token carries it as "gen".
    lastUsedAt: { type: Date, default: Date.now }, // last NORMAL activity. A refresh alone does not move it.
    // Set by every rotation: until then the refresh token just replaced may come back once more (its answer got lost),
    // as long as the new tokens were never used. Cleared on their first use (services/sessionService.js).
    retryUntil: Date,
    // Clean-up only: MongoDB deletes the document after this moment.
    // The real limits (idle, maximum length) are checked on every request (see services/sessionService.js).
    expiresAt: { type: Date, required: true },
    revokedAt: Date, // set when the session is ended on purpose. Empty = the session is active.
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

// MongoDB deletes a session by itself once expiresAt has passed (garbage collection, not a security check)
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Ends every open session of one staff account (logout-all, new password, deactivation)
sessionSchema.statics.revokeAll = function (staffId) {
  return this.updateMany({ staff: staffId, revokedAt: null }, { revokedAt: new Date() });
};

module.exports = mongoose.model('Session', sessionSchema, 'sessions');
