// Routes for the commission rate: /api/v1/commission
// Reading needs the 'commission' permission; changing it is for the owner and super-admins, with the password again.

const express = require('express');
const controller = require('../controllers/commissionController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const validator = require('../validators/commissionValidator');

const router = express.Router();

router.use(protect, requirePermission('commission'));

router
  .route('/')
  .get(controller.getCommission)
  .patch(restrictTo('owner', 'super-admin'), reauthLimiter, reauthenticate, validator.update, controller.updateCommission);

module.exports = router;
