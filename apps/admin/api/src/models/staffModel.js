// Staff model: the owner, super-admins and admins of the Tabibi Go admin panel.
// Stores login data (hashed password, failed attempts, lock time) and what each admin may access.

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES, PERMISSIONS } = require('../constants');

// Never sent to the client. select:false is not enough: it does not hide them on a freshly created document.
const HIDDEN_FIELDS = [
  'password',
  'passwordConfirm',
  '__v',
  'failedLoginAttempts',
  'lockedUntil',
  'passwordChangedAt',
];

const staffSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please tell us your name'],
      trim: true,
      maxlength: [100, 'Name is too long (maximum 100 characters)'],
    },
    email: {
      type: String,
      required: [true, 'Please provide your email'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email is too long'],
      // Safe regex: no character can match two parts, so it runs in linear time (the old one could freeze the server)
      match: [/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/, 'Please provide a valid email'],
    },
    role: {
      type: String,
      enum: { values: ROLES, message: '{VALUE} is not a valid role' },
      default: 'admin',
    },
    permissions: {
      type: [{ type: String, enum: { values: PERMISSIONS, message: '{VALUE} is not a valid permission' } }],
      default: [],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [10, 'Password must be at least 10 characters'],
      // bcrypt silently ignores everything after 72 bytes, so we reject longer passwords
      validate: {
        validator: (value) => Buffer.byteLength(value || '', 'utf8') <= 72,
        message: 'Password is too long (maximum 72 bytes)',
      },
      select: false,
    },
    passwordConfirm: {
      type: String,
      // Needed only while a password is being set. A plain `true` makes every save() of a loaded staff fail.
      required: [
        function () {
          return this.isNew || this.isModified('password');
        },
        'Please confirm your password',
      ],
      validate: {
        // runs on create() and save() only
        validator: function (value) {
          return value === this.password;
        },
        message: 'Passwords are not the same',
      },
    },
    passwordChangedAt: Date,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Staff',
    },
    lastLoginAt: Date,
    failedLoginAttempts: {
      type: Number,
      default: 0,
    },
    lockedUntil: Date,
    // Two-factor sign-in (Google Authenticator) is on. The secret itself lives in models/mfaCredentialModel.js.
    mfaEnabled: {
      type: Boolean,
      default: false,
    },
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        HIDDEN_FIELDS.forEach((field) => delete ret[field]);
        // The API uses `id` and `status` (never Mongo's `_id` / the stored `active` flag).
        ret.id = ret._id.toString();
        delete ret._id;
        if (ret.role === 'owner') ret.permissions = PERMISSIONS; // the owner can open everything
        ret.status = ret.active === false ? 'inactive' : 'active';
        delete ret.active;
        return ret;
      },
    },
  }
);

// The database itself allows only ONE owner
staffSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'owner' } });

// RULE: passwords change ONLY through save() (or create()), never findByIdAndUpdate.
// Update queries skip the save hooks below, so the password would be stored without hashing.

// Hash the password before saving
staffSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  this.passwordConfirm = undefined;
});

// Record when the password changed (1s back so a fresh token is not rejected)
staffSchema.pre('save', function () {
  if (!this.isModified('password') || this.isNew) return;
  this.passwordChangedAt = Date.now() - 1000;
});

// Hide deactivated staff from every find query.
// To include them (e.g. to reactivate someone), pass the query option { includeInactive: true }.
// $ne is wrapped in mongoose.trusted() because sanitizeFilter would otherwise reject our own operator.
staffSchema.pre(/^find/, function () {
  if (this.getOptions().includeInactive === true) return;
  this.find({ active: mongoose.trusted({ $ne: false }) });
});

staffSchema.methods.correctPassword = function (candidatePassword, staffPassword) {
  return bcrypt.compare(candidatePassword, staffPassword);
};

// The owner can open every area. Everyone else can open only the areas given to them.
staffSchema.methods.hasPermission = function (area) {
  return require('../security/staffPermissions').allows(this, area);
};

staffSchema.methods.changedPasswordAfter = function (jwtTimestamp) {
  if (!this.passwordChangedAt) return false;
  const changedAt = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
  return jwtTimestamp < changedAt;
};

module.exports = mongoose.model('Staff', staffSchema, 'staffs');
