// Platform settings shared by both APIs (SCHEMA.md 4.18). Today only commission_rate: a fraction from 0 to 0.5
// (0.10 means 10%) with at most 4 decimals. While the row does not exist, both APIs use 0.10.

const mongoose = require('mongoose');
const { SETTING_KEYS, MONEY } = require('../constants');

// at most 4 decimals, checked with a tolerance (0.1234 * 10000 is not exactly 1234 in floating point)
const fourDecimals = (value) => Math.abs(Math.round(value * 10000) - value * 10000) < 1e-6;

const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, enum: { values: SETTING_KEYS, message: 'Invalid setting key' }, required: true },
    // commission_rate is the only key today, so its rule applies to every row (a new key needs its own rule here).
    // An arrow function: update validators run without the document as `this`.
    value: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => value >= 0 && value <= MONEY.maxCommissionRate && fourDecimals(value),
        message: `commission_rate must be from 0 to ${MONEY.maxCommissionRate} with at most 4 decimals`,
      },
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

platformSettingSchema.index({ key: 1 }, { unique: true });

module.exports = mongoose.model('PlatformSetting', platformSettingSchema, 'platformsettings');
