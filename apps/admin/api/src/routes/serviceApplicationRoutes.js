// /api/v1/service-applications (v3): provider service applications and their assessments. /service-accesses is the
// v2 name of the same resource and is mounted on this router too (routes/index.js).
const express = require('express');
const controller = require('../controllers/serviceApplicationController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, requireAnyPermission, restrictTo, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const validator = require('../validators/serviceApplicationValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'examId', 'docId'].forEach((param) => router.param(param, checkIdParam));
router.use(protect, (req,res,next) => { res.set('Cache-Control','private, no-store'); res.set('Referrer-Policy','no-referrer'); next(); });
const review = requirePermission('service_applications');
const practical = requirePermission('practical_exams');
const read = requireAnyPermission('service_applications', 'practical_exams');

router.get('/', read, validator.list, controller.list);
router.get('/:id', read, controller.detail);

// documents & internal notes
router.get('/:id/documents/:docId/download-url', review, controller.getDocumentDownloadUrl);
router.patch('/:id/documents/:docId/approve', review, controller.approveDocument);
router.patch('/:id/documents/:docId/accept', review, controller.approveDocument);
router.patch('/:id/documents/:docId/reject', review, validator.rejectDocument, controller.rejectDocument);
router.post('/:id/notes', review, validator.addNote, controller.addNote);

// review
router.patch('/:id/start-review', review, controller.startReview);
router.patch('/:id/requirements/approve', review, validator.approveRequirements, controller.approveRequirements);
router.patch('/:id/request-info', review, validator.requestInfo, controller.requestInfo);
router.patch('/:id/assessment', review, practical, validator.setAssessment, controller.setAssessment);

// practical assessment appointment
router.post('/:id/practical-exams', practical, validator.schedulePractical, controller.schedulePractical);
router.patch('/:id/practical-exams/:examId', practical, validator.schedulePractical, controller.updatePractical);
router.patch('/:id/practical-exams/:examId/reschedule', practical, validator.schedulePractical, controller.updatePractical);
router.post('/:id/practical-exams/:examId/reschedule', practical, validator.schedulePractical, controller.updatePractical);
router.patch('/:id/practical-exams/:examId/start', practical, controller.startPractical);
router.patch('/:id/practical-exams/:examId/result', practical, validator.recordResult, controller.recordPracticalResult);
router.patch('/:id/practical-exams/:examId/cancel', practical, controller.cancelPractical);
router.patch('/:id/practical-exams/:examId/reschedule-request', practical, validator.reviewReschedule, controller.reviewPracticalReschedule);

// deprecated online exam assignment endpoint
router.post('/:id/online-exam', review, controller.onlineExamDeprecated);

// decisions
router.patch('/:id/retake', review, practical, validator.retake, controller.allowRetake);
router.patch('/:id/approve', review, controller.approve);
router.patch('/:id/reject', review, validator.reject, controller.reject);
router.patch(
  '/:id/revoke',
  review,
  restrictTo('owner', 'super-admin'),
  reauthLimiter,
  reauthenticate,
  validator.revoke,
  controller.revoke
);

module.exports = router;
