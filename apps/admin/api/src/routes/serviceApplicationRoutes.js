// /api/v1/service-applications (v3): provider service applications and their assessments. /service-accesses is the
// v2 name of the same resource and is mounted on this router too (routes/index.js).
const express = require('express');
const controller = require('../controllers/serviceApplicationController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const validator = require('../validators/serviceApplicationValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'examId', 'docId'].forEach((param) => router.param(param, checkIdParam));
router.use(protect, requirePermission('services'));

router.get('/', validator.list, controller.list);
router.get('/:id', controller.detail);

// documents & internal notes
router.get('/:id/documents/:docId/download-url', controller.getDocumentDownloadUrl);
router.patch('/:id/documents/:docId/approve', controller.approveDocument);
router.patch('/:id/documents/:docId/accept', controller.approveDocument);
router.patch('/:id/documents/:docId/reject', validator.rejectDocument, controller.rejectDocument);
router.post('/:id/notes', validator.addNote, controller.addNote);

// review
router.patch('/:id/start-review', controller.startReview);
router.patch('/:id/requirements/approve', validator.approveRequirements, controller.approveRequirements);
router.patch('/:id/request-info', validator.requestInfo, controller.requestInfo);
router.patch('/:id/assessment', validator.setAssessment, controller.setAssessment);

// practical assessment appointment
router.post('/:id/practical-exams', validator.schedulePractical, controller.schedulePractical);
router.patch('/:id/practical-exams/:examId', validator.schedulePractical, controller.updatePractical);
router.patch('/:id/practical-exams/:examId/reschedule', validator.schedulePractical, controller.updatePractical);
router.post('/:id/practical-exams/:examId/reschedule', validator.schedulePractical, controller.updatePractical);
router.patch('/:id/practical-exams/:examId/start', controller.startPractical);
router.patch('/:id/practical-exams/:examId/result', validator.recordResult, controller.recordPracticalResult);
router.patch('/:id/practical-exams/:examId/cancel', controller.cancelPractical);
router.patch('/:id/practical-exams/:examId/reschedule-request', validator.reviewReschedule, controller.reviewPracticalReschedule);

// deprecated online exam assignment endpoint
router.post('/:id/online-exam', controller.onlineExamDeprecated);

// decisions
router.patch('/:id/retake', validator.retake, controller.allowRetake);
router.patch('/:id/approve', controller.approve);
router.patch('/:id/reject', validator.reject, controller.reject);
router.patch(
  '/:id/revoke',
  restrictTo('owner', 'super-admin'),
  reauthLimiter,
  reauthenticate,
  validator.revoke,
  controller.revoke
);

module.exports = router;
