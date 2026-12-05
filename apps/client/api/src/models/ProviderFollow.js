const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
}, { timestamps: true });
schema.index({ patientId: 1, providerId: 1 }, { unique: true });
schema.index({ providerId: 1 });
schema.index({ patientId: 1, createdAt: -1, _id: -1 });
module.exports = mongoose.model('ProviderFollow', schema);
