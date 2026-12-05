// Routes for following bookings: /api/v1/bookings (read only). Needs the 'bookings' permission.

const express = require('express');
const controller = require('../controllers/bookingController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const bookingValidator = require('../validators/bookingValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

router.use(protect, requirePermission('bookings'));

router.get('/', bookingValidator.list, controller.getAllBookings);
router.get('/:id', controller.getBooking);

module.exports = router;
