
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    // Optional for phone-registered accounts (phone sign-up does not ask for an email).
    email: {
      type: String,
      required: function () {
        return !this.phone;
      },
      lowercase: true,
      trim: true
    },

    // Name as written on the national ID. Optional so existing documents (and Admin-created ones) stay valid.
    fullName: {
      type: String,
      trim: true
    },

    password: {
      type: String,
      required: function () {
        return !this.googleId;
      },
      select: false
    },

    sessionVersion: { type: Number, default: 0, min: 0 },

    googleId: {
      type: String
    },

    // Shared-contract field (SCHEMA.md 4.2, docs/database/DATABASE_ARCHITECTURE.md). The Admin API treats the
    // phone as the sign-in identity and reads it on the patients/providers screens. This app signs users in with
    // email, so the field is OPTIONAL here: a client-created account normally has no phone and the Admin still
    // reads the same document. Both APIs declare the same partial unique index below, so many accounts without a
    // phone can coexist (a plain unique index would reject the second phone-less document).
    // Stored in E.164 (+201xxxxxxxxx); src/utils/phone.js normalizes 01xxxxxxxxx and Arabic digits before saving.
    phone: {
      type: String,
      trim: true
    },

    phoneVerified: {
      type: Boolean,
      default: false
    },

    role: {
      type: String,
      enum: ["patient", "provider"],
      default: "patient",
      required: true
    },

    emailVerified: {
      type: Boolean,
      default: false
    },

    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// "Unique when set" indexes, IDENTICAL to the Admin API's userModel so both servers agree on the shared
// "users" collection. A plain (non-partial) unique index on a field the other side leaves empty would make
// the second such document fail with a duplicate-key error.
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: "string" } } });

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password") || !this.password) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare password
userSchema.methods.comparePassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Shared collection name (SCHEMA.md 4.2). Both the Client API and the Admin API use "users".
const User = mongoose.model("User", userSchema, "users");

module.exports = User;
