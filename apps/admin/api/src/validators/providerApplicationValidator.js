// Request checks for /provider-applications: queue filters and rejection reasons.

const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { validate, readReason } = require('./common');
const { APPLICATION_STATUSES } = require('../constants');

// Statuses an admin may filter by (everything except draft: a draft is not submitted yet)
const VISIBLE_STATUSES = APPLICATION_STATUSES.filter((status) => status !== 'draft');

// GET /provider-applications?status=&professionId=
exports.list = validate((req) => {
  const status = req.query.status ?? 'all';
  if (status !== 'all' && !VISIBLE_STATUSES.includes(status)) {
    throw new AppError(`status must be all or one of: ${VISIBLE_STATUSES.join(', ')}`, 400);
  }
  if (req.query.professionId !== undefined && !isId(req.query.professionId)) {
    throw new AppError('professionId must be a valid id', 400);
  }
});

// PATCH .../reject   { rejectionReason }: 5 to 500 characters (the provider will read it)
exports.reject = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason) };
});
