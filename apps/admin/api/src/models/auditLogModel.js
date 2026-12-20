// Audit log: who did what, to whom, when and from which IP.
// Entries are only ever added. They are never changed or deleted, not even by our own code.

const mongoose = require('mongoose');
const { AUDIT_ACTIONS, AUDIT_TARGET_MODELS } = require('../constants');

const auditLogSchema = new mongoose.Schema(
  {
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // who did it (empty for a failed login)
    // What it was done to: a staff member, an application, a document ...
    // targetModel says which one. Entries written before targetModel existed are all Staff.
    target: {
      type: mongoose.Schema.Types.ObjectId,
      ref: function () {
        return this.targetModel || 'Staff';
      },
    },
    targetModel: { type: String, enum: AUDIT_TARGET_MODELS },
    // Only these keys can be stored. Anything else is dropped, so a password can never end up in the log.
    meta: {
      email: String,
      role: String,
      previousRole: String,
      permissions: { type: [String], default: undefined },
      previousPermissions: { type: [String], default: undefined },
      status: String, // the new status of an application or document
      previousStatus: String,
      fields: { type: [String], default: undefined }, // changed field names only, never profile values
      reason: String, // why it was rejected
      documentType: String,
      result: String, // interview / practical exam result
      previousResult: String,
      scheduledAt: Date,
      previousScheduledAt: Date,
      method: String, // two-factor: totp or recovery
      recoveryCodesLeft: Number,
      code: String, // the code of a profession or a catalog item
      serviceAccessId: mongoose.Schema.Types.ObjectId, // service access (Step 14)
      catalogCode: String,
      examType: String,
      // money (Step 15): piastres. Never the transfer reference, a password or a phone number.
      amount: Number,
      previousAmount: Number,
      balanceAfter: Number,
      previousRate: Number,
      newRate: Number,
    },
    ip: String,
    userAgent: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 }); // "my latest actions" (dashboard) and the actor filter

// Append-only: every way of changing or deleting an entry is blocked
const blocked = () => {
  throw new Error('Audit logs are append-only');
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
].forEach((operation) => auditLogSchema.pre(operation, { document: true, query: true }, blocked));
auditLogSchema.pre('save', function () {
  if (!this.isNew) blocked();
});

module.exports = mongoose.model('AuditLog', auditLogSchema, 'auditlogs');
