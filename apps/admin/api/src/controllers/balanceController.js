// Balances, the ledger, bank top-ups, adjustments and the reconciliation over HTTP. Amounts are integer PIASTRES.
// The rules live in services/balanceService.js, topupService.js and ledgerService.js; input checks in
// validators/balanceValidator.js. Recording, direct recording and adjusting move money, so the routes ask for the
// password again; rejecting a top-up moves no money and does not.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const balanceService = require('../services/balanceService');
const topupService = require('../services/topupService');
const ledgerService = require('../services/ledgerService');

const send = (res, statusCode, data) => res.status(statusCode).json({ status: 'success', data });
const sendList = (res, key, { total, page, ...rest }) =>
  res.status(200).json({ status: 'success', results: rest[key].length, total, page, data: { [key]: rest[key] } });

// GET /balance/providers?state=&q=&page=&limit=
exports.getProviders = catchAsync(async (req, res) => sendList(res, 'providers', await balanceService.listProviders(req.query)));

// GET /balance/providers/:providerId
exports.getProvider = catchAsync(async (req, res) => send(res, 200, await balanceService.providerDetail(req.params.providerId)));

// GET /balance/ledger?providerId=&type=&from=&to=&page=&limit=
exports.getLedger = catchAsync(async (req, res) => sendList(res, 'entries', await ledgerService.list(req.query)));

// GET /balance/top-ups?status=&providerId=&page=&limit=
exports.getTopups = catchAsync(async (req, res) => sendList(res, 'topups', await topupService.list(req.query)));

// GET /balance/top-ups/:id
exports.getTopup = catchAsync(async (req, res) => send(res, 200, { topup: await topupService.get(req.params.id) }));

// POST /balance/top-ups   body: { providerId, amount, transferReference, currentPassword }
exports.recordDirect = catchAsync(async (req, res) => send(res, 201, await topupService.recordDirect(requestContext(req), req.body)));

// PATCH /balance/top-ups/:id/record   body: { currentPassword, amount? }
exports.recordTopup = catchAsync(async (req, res) =>
  send(res, 200, await topupService.record(requestContext(req), req.params.id, req.body))
);

// PATCH /balance/top-ups/:id/reject   body: { rejectionReason }
exports.rejectTopup = catchAsync(async (req, res) =>
  send(res, 200, { topup: await topupService.reject(requestContext(req), req.params.id, req.body.rejectionReason) })
);

// POST /balance/providers/:providerId/adjustments   body: { amount, reason, requestId, currentPassword }
exports.adjust = catchAsync(async (req, res) =>
  send(res, 201, await balanceService.adjust(requestContext(req), req.params.providerId, req.body))
);

// GET /balance/reconciliation
exports.getReconciliation = catchAsync(async (req, res) => send(res, 200, await balanceService.reconciliation()));
