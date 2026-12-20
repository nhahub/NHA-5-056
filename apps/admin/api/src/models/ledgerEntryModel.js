// One change of a provider's balance (SCHEMA.md 4.16). APPEND-ONLY: never updated, never deleted, by both APIs
// (save() of an existing entry and every update and delete operation are blocked here, like the audit log).
// A mistake is corrected with a NEW adjustment entry. Amounts are integer PIASTRES. Written only through
// postLedgerEntry (services/ledgerService.js), inside a transaction, together with the balance.

const mongoose = require('mongoose');
const { LEDGER_TYPES } = require('../constants');

const integer = (field) => ({ validator: Number.isInteger, message: `${field} is an integer number of piastres` });

const ledgerEntrySchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    type: { type: String, enum: { values: LEDGER_TYPES, message: 'Invalid ledger entry type' }, required: true },
    // positive adds money, negative takes money; never zero
    amount: {
      type: Number,
      required: true,
      validate: [integer('amount'), { validator: (value) => value !== 0, message: 'amount cannot be 0' }],
    },
    balanceAfter: { type: Number, required: true, validate: integer('balanceAfter') }, // from the $inc result
    reference: String, // booking id, top-up id or transfer reference this entry belongs to
    reason: { type: String, trim: true, minlength: 5, maxlength: 300 }, // required for an adjustment
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // empty for entries made by the system
    // welcome:<providerId>, topup:<banktopupId>, commission:<bookingId>, adjustment:<requestId>
    idempotencyKey: { type: String, required: true },
    meta: { type: new mongoose.Schema({ bookingPrice: Number, rate: Number }, { _id: false }) }, // commission only
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

ledgerEntrySchema.index({ idempotencyKey: 1 }, { unique: true });
ledgerEntrySchema.index({ providerId: 1, createdAt: -1 });
ledgerEntrySchema.index({ type: 1, createdAt: -1 });

ledgerEntrySchema.pre('validate', function () {
  if (this.type === 'adjustment' && !this.reason) {
    this.invalidate('reason', 'reason (5 to 300 characters) is required for an adjustment');
  }
});

// Append-only: every way of changing or deleting an entry is blocked
const blocked = () => {
  throw new Error('Ledger entries are append-only: post a new adjustment instead');
};
[
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'findOneAndReplace',
  'findOneAndDelete',
  'deleteOne',
  'deleteMany',
].forEach((operation) => ledgerEntrySchema.pre(operation, { document: true, query: true }, blocked));
ledgerEntrySchema.pre('save', function () {
  if (!this.isNew) blocked();
});

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema, 'ledgerentries');
