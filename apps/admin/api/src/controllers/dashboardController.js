// The admin home page over HTTP: every section the logged-in staff may see (services/dashboardService.js).

const catchAsync = require('../utils/catchAsync');
const dashboardService = require('../services/dashboardService');

// GET /dashboard
exports.getDashboard = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await dashboardService.build(req.staff) });
});
