const mongoose = require('mongoose');
// One bounded record per account, never stores QR plaintext or biometric bytes.
const schema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  captureId: { type: String, required: true },
  secretHash: { type: String, required: true },
  state: { type: String, enum: ['open', 'completed', 'cancelled'], required: true },
  issuedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserDocument', default: null },
}, { versionKey: false });
// Open rows expire at the QR deadline; consumed rows retain a short owner-only receipt.
// Explicit expiry and state checks remain authoritative even if the TTL monitor is delayed.
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('PatientCaptureSession', schema);
