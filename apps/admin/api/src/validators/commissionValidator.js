// Request checks for /commission: the new rate, a fraction (0.10 means 10%) from 0 to 0.5 with at most 4 decimals.

const AppError = require('../utils/appError');
const { validate } = require('./common');
const { MONEY } = require('../constants');

// at most 4 decimals, checked with a tolerance (never with ===)
const fourDecimals = (value) => Math.abs(Math.round(value * 10000) - value * 10000) < 1e-6;

// PATCH /commission   { rate, currentPassword } (the password is checked before this)
exports.update = validate((req) => {
  const { rate } = req.body;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate > MONEY.maxCommissionRate || !fourDecimals(rate)) {
    throw new AppError(`rate must be a number from 0 to ${MONEY.maxCommissionRate} with at most 4 decimals (0.10 means 10%)`, 400);
  }
  req.body = { rate };
});
