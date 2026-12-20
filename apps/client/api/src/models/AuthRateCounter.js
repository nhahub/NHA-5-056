const mongoose = require('mongoose');
// Fixed-window counters shared across API replicas. No raw email, phone or IP stored.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true }
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('AuthRateCounter', schema, 'authratecounters');
