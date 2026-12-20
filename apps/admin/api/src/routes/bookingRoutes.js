// Booking monitoring and guarded lifecycle interventions. Needs the 'bookings' permission.

const express = require('express');
const controller = require('../controllers/bookingController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const bookingValidator = require('../validators/bookingValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

router.use(protect, requirePermission('bookings'));

router.get('/', bookingValidator.list, controller.getAllBookings);
router.get('/:id', controller.getBooking);
router.post('/:id/visit-start/override', requirePermission('booking_verification_override'), reauthLimiter, reauthenticate, bookingValidator.visitIntervention, controller.overrideVisitStart);
router.post('/:id/visit-dispute/resolve', requirePermission('booking_completion_review'), reauthLimiter, reauthenticate, bookingValidator.visitDisputeResolution, controller.resolveVisitDispute);
// a note on a flagged visit: no money or status changes, so no password step (it is still audited)
router.post('/:id/visit-review/acknowledge', requirePermission('booking_completion_review'), bookingValidator.visitReviewAcknowledgement, controller.acknowledgeVisitReview);

module.exports = router;
