// The commission rate over HTTP. A new rate applies only to bookings that complete AFTER the change: the Client API
// reads it when a booking completes and takes the commission then (services/commissionService.js).

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const commissionService = require('../services/commissionService');

// GET /commission
exports.getCommission = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await commissionService.current() });
});

// PATCH /commission   body: { rate, currentPassword }
exports.updateCommission = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await commissionService.update(requestContext(req), req.body.rate) });
});
