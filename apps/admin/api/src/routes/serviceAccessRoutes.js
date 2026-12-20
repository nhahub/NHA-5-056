// Routes for providers' service requests: /api/v1/service-accesses
// Every route needs a valid login and the 'services' permission. The daily actions (exam, approve, reject) do not
// ask for the password; revoke is for the owner and super-admins only and asks for the password again.

const express = require('express');
const controller = require('../controllers/serviceAccessController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const validator = require('../validators/serviceAccessValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'examId'].forEach((param) => router.param(param, checkIdParam));

router.use(protect, requirePermission('services'));

router.get('/', validator.list, controller.getAllAccesses);
router.get('/:id', controller.getAccess);

router.post('/:id/exams', validator.scheduleExam, controller.scheduleExam);
router.patch('/:id/exams/:examId', validator.updateExam, controller.updateExam);
router.patch('/:id/exams/:examId/complete', validator.completeExam, controller.completeExam);
router.patch('/:id/exams/:examId/cancel', controller.cancelExam);

router.patch('/:id/approve', controller.approveAccess);
router.patch('/:id/reject', validator.reject, controller.rejectAccess);
router.patch('/:id/revoke', restrictTo('owner', 'super-admin'), reauthLimiter, reauthenticate, validator.revoke, controller.revokeAccess);

module.exports = router;
