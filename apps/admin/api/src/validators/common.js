// Shared request checks. A validator runs in the route, after protect / the permission guards and before the
// controller: it answers 400 for bad input, and it may replace req.body with the cleaned, whitelisted values
// (trimmed text, defaults, no duplicates). Checks that need the database stay in the services.

const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');

// Turns a check (req) => void into Express middleware. The check throws an AppError for bad input.
exports.validate = (check) => (req, res, next) => {
  try {
    check(req);
    next();
  } catch (err) {
    next(err);
  }
};

// For router.param('id', checkIdParam): a malformed id answers 400 before any query
// (the same text the error handler gives for a CastError: "Invalid _id: abc.")
exports.checkIdParam = (req, res, next, value) =>
  isId(value) ? next() : next(new AppError(`Invalid _id: ${value}.`, 400));

// A required reason that the provider or patient will read: 5 to 500 characters after trimming
exports.readReason = (value, field = 'rejectionReason') => {
  const reason = typeof value === 'string' ? value.trim() : '';
  if (reason.length < 5 || reason.length > 500) {
    throw new AppError(`${field} is required (5 to 500 characters)`, 400);
  }
  return reason;
};

exports.readSearch = (value) => (typeof value === 'string' ? value.trim().slice(0, 80) : '');
