'use strict';
const mongoose = require('mongoose');

// Dedicated collection: never shares Client auth counters or evictable Redis cache.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  generation: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  observedAt: { type: Date, required: true },
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
module.exports = mongoose.model('AdminRateCounter', schema, 'admin_rate_counters');
