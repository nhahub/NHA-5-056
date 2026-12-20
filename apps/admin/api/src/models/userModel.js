// Sign-in identity of patients and providers: phone with an SMS code, or Google (SCHEMA.md 4.2).
// The Client API creates and owns these documents. The Admin API only reads role, phone, email, phoneVerified,
// isActive and createdAt.

const mongoose = require('mongoose');
const { USER_ROLES } = require('../constants');

// Egyptian mobile in E.164: +20 then 10, 11, 12 or 15, then 8 digits
const EGYPT_MOBILE = /^\+20(10|11|12|15)\d{8}$/;

const userSchema = new mongoose.Schema(
  {
    role: { type: String, enum: USER_ROLES, required: true }, // set at sign-up, never changes
    // NOT required: the Client API owns the sign-in and creates these documents with email + password, so a
    // client-created account usually has no phone. `required` would also make an Admin save() of such a document
    // fail validation (for example when an admin deactivates a patient).
    phone: {
      type: String,
      trim: true,
      match: [EGYPT_MOBILE, 'phone must be an Egyptian mobile number like +201012345678'],
    },
    email: { type: String, lowercase: true, trim: true },
    googleId: { type: String, select: false }, // never returned by any API
    phoneVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, required: true, default: true }, // inactive accounts cannot sign in
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.googleId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// "Unique when set": a partial index, so many accounts created by the Client API (email sign-in, no phone) can
// share the collection. Must stay identical to apps/client/api/src/models/User.js.
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });
// "Unique when set": a partial index, so many users can have no email / no Google account
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } });

module.exports = mongoose.model('User', userSchema, 'users');
