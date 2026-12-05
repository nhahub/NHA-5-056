// Request checks for /reports: the date range (utils/reportRange.js: Egypt dates, at most 366 days, groupBy rules)
// and the size of the top lists.

const AppError = require('../utils/appError');
const { readRange } = require('../utils/reportRange');
const { validate } = require('./common');

// from / to (overview, top lists)
exports.range = validate((req) => {
  readRange(req.query);
});

// from / to / groupBy (the series)
exports.series = validate((req) => {
  readRange(req.query, { groupBy: true });
});

// from / to / limit (top services, top providers): limit 1 to 20, default 10
exports.top = validate((req) => {
  readRange(req.query);
  const { limit } = req.query;
  if (limit !== undefined && !(/^\d+$/.test(limit) && Number(limit) >= 1 && Number(limit) <= 20)) {
    throw new AppError('limit must be a whole number from 1 to 20', 400);
  }
});
