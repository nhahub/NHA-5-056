// The platform commission rate (Step 15, platformsettings commission_rate). The new rate applies only to bookings
// that complete AFTER the change: the Client API reads it when a booking completes and takes the commission then.
// The Admin API never takes commission. While the row does not exist, both APIs use 0.10. Per-profession or
// per-service rates are in BACKLOG.md.

const PlatformSetting = require('../models/platformSettingModel');
const AppError = require('../utils/appError');
const auditService = require('./auditService');
const { MONEY } = require('../constants');

const KEY = 'commission_rate';
const percentOf = (rate) => Number((rate * 100).toFixed(2)); // 0.15 -> 15, not 15.000000000000002
const sameRate = (a, b) => Math.abs(a - b) < 1e-9;

// GET /commission: { rate, percent, source: setting | default, updatedAt, updatedBy }
exports.current = async () => {
  const setting = await PlatformSetting.findOne({ key: KEY })
    .populate({ path: 'updatedBy', select: 'name email role', options: { includeInactive: true } })
    .lean();
  if (!setting) {
    const rate = MONEY.defaultCommissionRate;
    return { rate, percent: percentOf(rate), source: 'default', updatedAt: null, updatedBy: null };
  }
  return {
    rate: setting.value,
    percent: percentOf(setting.value),
    source: 'setting',
    updatedAt: setting.updatedAt,
    updatedBy: setting.updatedBy || null,
  };
};

// PATCH /commission   { rate } (checked by validators/commissionValidator.js). Answer { rate, previousRate }.
exports.update = async (ctx, rate) => {
  const previousRate = (await exports.current()).rate;
  if (sameRate(previousRate, rate)) throw new AppError(`The rate is already ${previousRate}`, 400);

  const setting = await PlatformSetting.findOneAndUpdate(
    { key: KEY },
    { $set: { value: rate, updatedBy: ctx.staff._id } },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true }
  );
  await auditService.record(ctx, 'commission.rate_changed', {
    target: setting._id,
    targetModel: 'PlatformSetting',
    meta: { previousRate, newRate: rate },
  });
  return { rate: setting.value, previousRate };
};
