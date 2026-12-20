// Reports over HTTP (read only, nothing goes to the audit log): services/reportService.js.
// Every answer is { status, data: { from, to, groupBy (series only), ...the report } } with Egypt dates.

const catchAsync = require('../utils/catchAsync');
const { readRange } = require('../utils/reportRange');
const reportService = require('../services/reportService');

const send = (res, data) => res.status(200).json({ status: 'success', data });
const limitOf = (query) => (query.limit === undefined ? 10 : Number(query.limit));

// GET /reports/overview?from=&to=
exports.getOverview = catchAsync(async (req, res) => send(res, await reportService.overview(readRange(req.query))));

// GET /reports/bookings?from=&to=&groupBy=
exports.getBookings = catchAsync(async (req, res) => send(res, await reportService.bookings(readRange(req.query, { groupBy: true }))));

// GET /reports/revenue?from=&to=&groupBy=
exports.getRevenue = catchAsync(async (req, res) => send(res, await reportService.revenue(readRange(req.query, { groupBy: true }))));

// GET /reports/top-services?from=&to=&limit=
exports.getTopServices = catchAsync(async (req, res) =>
  send(res, await reportService.topServices(readRange(req.query), limitOf(req.query)))
);

// GET /reports/top-providers?from=&to=&limit=
exports.getTopProviders = catchAsync(async (req, res) =>
  send(res, await reportService.topProviders(readRange(req.query), limitOf(req.query)))
);
