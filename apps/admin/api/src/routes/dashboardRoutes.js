// Route of the admin home page: /api/v1/dashboard
// Only a login is needed: each section checks its own permission or role (services/dashboardService.js).

const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middlewares/authenticate');

const router = express.Router();

router.get('/', protect, dashboardController.getDashboard);

module.exports = router;
