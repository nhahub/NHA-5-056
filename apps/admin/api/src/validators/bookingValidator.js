// Request checks for /bookings (read only): the list filters. A bad value answers 400 with the allowed values.

const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { isDate } = require('../utils/reportRange');
const { validate } = require('./common');
const { BOOKING_STATUSES, BOOKING_SOURCES, PAYMENT_STATUSES } = require('../constants');

const fail = (message) => {
  throw new AppError(message, 400);
};
const SORTS = ['created_desc', 'scheduled_asc', 'scheduled_desc'];
const oneOf = (value, allowed, name) => {
  if (value !== undefined && !allowed.includes(value)) fail(`${name} must be one of: ${allowed.join(', ')}`);
};

// GET /bookings?status=&source=&paymentStatus=&providerId=&patientId=&catalogId=&from=&to=&sort=
exports.list = validate((req) => {
  const q = req.query;
  oneOf(q.status, ['all', ...BOOKING_STATUSES], 'status');
  oneOf(q.source, BOOKING_SOURCES, 'source');
  oneOf(q.paymentStatus, PAYMENT_STATUSES, 'paymentStatus');
  oneOf(q.sort, SORTS, 'sort');
  oneOf(q.stale, ['true'], 'stale');
  oneOf(q.visitReview, ['pending', 'reviewed'], 'visitReview');
  if (q.stale === 'true' && q.status && q.status !== 'all' && !['confirmed','upcoming','provider_on_the_way','arrived','in_progress'].includes(q.status)) fail('Invalid stale booking status');
  ['providerId', 'patientId', 'catalogId'].forEach((name) => {
    if (q[name] !== undefined && !isId(q[name])) fail(`${name} must be a valid id`);
  });

  ['from', 'to'].forEach((name) => {
    if (q[name] !== undefined && !isDate(q[name])) fail(`${name} must be a date written YYYY-MM-DD (Egypt time)`);
  });
  if (q.from !== undefined && q.to !== undefined && q.from > q.to) fail('from must not be after to');
});

exports.visitIntervention = validate((req) => {
  if (typeof req.body?.reason !== 'string' || req.body.reason.trim().length < 10 || req.body.reason.trim().length > 1000) {
    fail('reason must be between 10 and 1000 characters');
  }
});

exports.visitReviewAcknowledgement = validate((req) => {
  if (typeof req.body?.note !== 'string' || req.body.note.trim().length < 10 || req.body.note.trim().length > 1000) {
    fail('note must be between 10 and 1000 characters');
  }
});

exports.visitDisputeResolution = validate((req) => {
  if (req.body?.decision === undefined) fail('decision is required');
  oneOf(req.body.decision, ['resolve', 'dismiss'], 'decision');
  if (typeof req.body?.reason !== 'string' || req.body.reason.trim().length < 10 || req.body.reason.trim().length > 1000) {
    fail('reason must be between 10 and 1000 characters');
  }
});
