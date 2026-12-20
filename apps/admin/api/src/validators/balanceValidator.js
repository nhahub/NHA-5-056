// Request checks for /balance. Every amount is a JSON INTEGER of PIASTRES (a string or a decimal is 400), and the
// messages say so. Ids in the query and the body are checked; the date range of the ledger needs timezones.

const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { validate, readReason } = require('./common');
const { LEDGER_TYPES, TOPUP_STATUSES, MONEY } = require('../constants');

const fail = (message) => {
  throw new AppError(message, 400);
};
const WITH_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i;
const TRANSFER_REFERENCE = /^[A-Za-z0-9 _/-]{3,64}$/;
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;

const checkQueryId = (query, name) => {
  if (query[name] !== undefined && !isId(query[name])) fail(`${name} must be a valid id`);
};
const topupAmount = (value) => {
  if (!Number.isInteger(value) || value < MONEY.minTopup || value > MONEY.maxTopup) {
    fail(`amount is in piastres: a whole number from ${MONEY.minTopup} (200 EGP) to ${MONEY.maxTopup}`);
  }
  return value;
};
const dateOf = (value, name) => {
  const date = typeof value === 'string' && WITH_TIMEZONE.test(value) ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) fail(`${name} must be a date and time with a timezone, for example 2026-12-01T00:00:00Z`);
  return date;
};

// GET /balance/providers?state=all|zero_or_negative|positive&q=
exports.listProviders = validate((req) => {
  if (!['all', 'zero_or_negative', 'positive'].includes(req.query.state ?? 'all')) {
    fail('state must be all, zero_or_negative or positive');
  }
  const { q } = req.query;
  if (q !== undefined && (typeof q !== 'string' || q.trim().length > 50)) fail('q must be text, up to 50 characters');
});

// GET /balance/ledger?providerId=&type=&from=&to=   (from inclusive, to exclusive)
exports.ledger = validate((req) => {
  const { type, from, to } = req.query;
  checkQueryId(req.query, 'providerId');
  if (type !== undefined && !LEDGER_TYPES.includes(type)) fail(`type must be one of: ${LEDGER_TYPES.join(', ')}`);
  const start = from !== undefined ? dateOf(from, 'from') : null;
  const end = to !== undefined ? dateOf(to, 'to') : null;
  if (start && end && start >= end) fail('from must be before to');
});

// GET /balance/top-ups?status=pending (default) | recorded | rejected | all&providerId=
exports.listTopups = validate((req) => {
  const status = req.query.status ?? 'pending';
  if (status !== 'all' && !TOPUP_STATUSES.includes(status)) fail(`status must be all or one of: ${TOPUP_STATUSES.join(', ')}`);
  checkQueryId(req.query, 'providerId');
});

// POST /balance/top-ups   { providerId, amount, transferReference, currentPassword } (password checked before this)
exports.recordDirect = validate((req) => {
  const { providerId, amount, transferReference } = req.body;
  if (!isId(providerId)) fail('providerId must be a valid id');
  topupAmount(amount);
  const reference = typeof transferReference === 'string' ? transferReference.trim() : '';
  if (!TRANSFER_REFERENCE.test(reference)) fail('transferReference must be 3 to 64 letters, digits, spaces, -, _ or /');
  req.body = { providerId, amount, transferReference: reference };
});

// PATCH /balance/top-ups/:id/record   { currentPassword, amount? } (amount: the corrected one, from the bank)
exports.record = validate((req) => {
  const { amount } = req.body;
  req.body = { amount: amount === undefined ? undefined : topupAmount(amount) };
});

// PATCH /balance/top-ups/:id/reject   { rejectionReason } (the provider reads it)
exports.rejectTopup = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason) };
});

// POST /balance/providers/:providerId/adjustments   { amount, reason, requestId, currentPassword }
exports.adjustment = validate((req) => {
  const { amount, reason, requestId } = req.body;
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > MONEY.maxAdjustment) {
    fail(`amount is in piastres: a whole number that is not 0, at most ${MONEY.maxAdjustment} up or down (positive adds, negative takes)`);
  }
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (cleanReason.length < 5 || cleanReason.length > 300) fail('reason is required (5 to 300 characters); the provider reads it');
  if (typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) {
    fail('requestId must be 8 to 64 letters, digits, _ or - (a new one for every adjustment)');
  }
  req.body = { amount, reason: cleanReason, requestId };
});
