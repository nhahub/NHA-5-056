// Two-factor (Google Authenticator) data of one staff account. It has its own collection, away from Staff,
// so no staff query can ever carry a secret. The secret is encrypted (AES-256-GCM, security/mfaCrypto.js) and
// the recovery codes are stored only as SHA-256 hashes.

const mongoose = require('mongoose');

const mfaCredentialSchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, unique: true },
    secret: { type: String, select: false }, // the active secret, encrypted
    pendingSecret: { type: String, select: false }, // a new secret waiting for its first code (setup)
    pendingExpiresAt: Date,
    enabledAt: Date,
    // The 30-second step of the last accepted code. A code of this step or an older one is refused (no replay).
    lastUsedStep: { type: Number, default: 0 },
    recoveryCodeHashes: { type: [String], select: false, default: [] },
    failedAttempts: { type: Number, default: 0 }, // wrong codes in a row
    lockedUntil: Date,
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model('MfaCredential', mfaCredentialSchema, 'mfacredentials');
