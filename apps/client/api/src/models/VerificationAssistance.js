const mongoose = require('mongoose');
// One current assistance request per account. This is a coordination record, not verification evidence.
const schema = new mongoose.Schema({
  _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  role: { type: String, enum: ['patient','provider'], required: true, immutable: true },
  state: { type: String, enum: ['requested','acknowledged','closed','cancelled'], required: true },
  revision: { type: Number, required: true, min: 1 },
  requestedAt: { type: Date, required: true },
  handledAt: Date,
  handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
}, { timestamps: true, versionKey: false, collection: 'verificationassistance' });
schema.index({ role: 1, state: 1, requestedAt: 1, _id: 1 });
module.exports = mongoose.model('VerificationAssistance', schema);
