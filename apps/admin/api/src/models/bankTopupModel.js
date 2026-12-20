// A bank transfer from a provider to the platform (SCHEMA.md 4.17, states 5.6). The provider says "I transferred X
// with reference R" in the Client app (pending); an admin matches it with the bank statement and records it (the
// ledger entry and the balance change in the same transaction), or rejects it; an admin can also record one directly.
// amount is integer PIASTRES. The transfer reference is unique, so a rejected one can never be used again.

const mongoose = require('mongoose');
const { TOPUP_STATUSES, MONEY } = require('../constants');

const bankTopupSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    amount: {
      type: Number,
      required: true,
      min: [MONEY.minTopup, `amount is in piastres: at least ${MONEY.minTopup} (200 EGP)`],
      validate: { validator: Number.isInteger, message: 'amount is an integer number of piastres' },
    },
    transferReference: {
      type: String,
      required: true,
      trim: true,
      match: [/^[A-Za-z0-9 _/-]{3,64}$/, 'transferReference must be 3 to 64 letters, digits, spaces, -, _ or /'],
    },
    status: {
      type: String,
      enum: { values: TOPUP_STATUSES, message: 'Invalid top-up status' },
      required: true,
      default: 'pending',
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    recordedAt: Date,
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

bankTopupSchema.index({ transferReference: 1 }, { unique: true });
bankTopupSchema.index({ status: 1, createdAt: 1 });
bankTopupSchema.index({ providerId: 1, createdAt: -1 });

// rejectionReason only when rejected (and then required); recordedBy and recordedAt only when recorded
// (recordedAt is then required; recordedBy is empty only for fake seed data, where no staff recorded it)
bankTopupSchema.pre('validate', function () {
  if (this.status === 'rejected' && !(this.rejectionReason && this.rejectionReason.length >= 5)) {
    this.invalidate('rejectionReason', 'rejectionReason (5 to 500 characters) is required when the status is rejected');
  }
  if (this.status !== 'rejected' && this.rejectionReason) {
    this.invalidate('rejectionReason', 'rejectionReason is only allowed when the status is rejected');
  }
  if (this.status === 'recorded' && !this.recordedAt) {
    this.invalidate('recordedAt', 'recordedAt is required when the status is recorded');
  }
  if (this.status !== 'recorded' && (this.recordedBy || this.recordedAt)) {
    this.invalidate('recordedAt', 'recordedBy and recordedAt are only allowed when the status is recorded');
  }
});

module.exports = mongoose.model('BankTopup', bankTopupSchema, 'banktopups');
