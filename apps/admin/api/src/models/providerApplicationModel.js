// A provider's verification application, one per provider (SCHEMA.md 4.6). The Client API creates and submits it;
// the Admin API reviews it. Lifecycle (SCHEMA.md 5.1): draft -> submitted -> under_review -> interview_required ->
// approved | rejected, and rejected -> draft when the provider re-applies.

const mongoose = require('mongoose');
const { APPLICATION_STATUSES } = require('../constants');

const providerApplicationSchema = new mongoose.Schema(
  {
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
    // A snapshot of the profile's profession when the application is submitted
    professionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Profession',
      required: [
        function () {
          return this.status !== 'draft';
        },
        'professionId is required once the application is submitted',
      ],
    },
    licenseNumber: { type: String, trim: true, maxlength: 50 },
    licenseExpiry: Date,
    status: {
      type: String,
      enum: { values: APPLICATION_STATUSES, message: 'Invalid application status' },
      required: true,
      default: 'draft',
    },
    // Shared optimistic concurrency counter for evidence and staff review writes.
    reviewRevision: { type: Number, default: 0, min: 0 },
    submittedAt: Date,
    reviewedAt: Date, // the last review step; for approved or rejected it is the decision time
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

providerApplicationSchema.index({ providerId: 1 }, { unique: true });
providerApplicationSchema.index({ status: 1, submittedAt: 1 });

// SCHEMA.md: rejectionReason (5 to 500 characters) is required when rejected and forbidden otherwise
providerApplicationSchema.pre('validate', function () {
  if (this.status === 'rejected' && !(this.rejectionReason && this.rejectionReason.length >= 5)) {
    this.invalidate('rejectionReason', 'rejectionReason (5 to 500 characters) is required when the status is rejected');
  }
  if (this.status !== 'rejected' && this.rejectionReason) {
    this.invalidate('rejectionReason', 'rejectionReason is only allowed when the status is rejected');
  }
});

module.exports = mongoose.model('ProviderApplication', providerApplicationSchema, 'providerapplications');
