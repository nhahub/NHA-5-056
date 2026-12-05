// Routes for the reports: /api/v1/reports (read only, nothing goes to the audit log). Needs the 'reports' permission.

const express = require('express');
const controller = require('../controllers/reportController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const reportValidator = require('../validators/reportValidator');

const router = express.Router();

router.use(protect, requirePermission('reports'));

router.get('/overview', reportValidator.range, controller.getOverview);
router.get('/bookings', reportValidator.series, controller.getBookings);
router.get('/revenue', reportValidator.series, controller.getRevenue);
router.get('/top-services', reportValidator.top, controller.getTopServices);
router.get('/top-providers', reportValidator.top, controller.getTopProviders);

module.exports = router;
