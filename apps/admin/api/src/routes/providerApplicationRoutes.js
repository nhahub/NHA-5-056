// Routes for reviewing provider applications: /api/v1/provider-applications
// Every route requires authentication and its own review, interview or legacy provider scope.
// Review actions do not ask for the password again: they are daily work, and each one is in the audit log.

const express = require('express');
const controller = require('../controllers/providerApplicationController');
const { interviews, exams } = require('../controllers/assessmentController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const applicationValidator = require('../validators/providerApplicationValidator');
const assessmentValidator = require('../validators/assessmentValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'docId', 'itemId'].forEach((param) => router.param(param, checkIdParam));

router.use(protect, (req,res,next) => { res.set('Cache-Control','private, no-store'); res.set('Referrer-Policy','no-referrer'); next(); });
const review = requirePermission('provider_applications');
const interview = requirePermission('interviews');
const legacyProvider = requirePermission('providers');

const assistance = require('../controllers/verificationAssistanceController');
router.get('/assistance', review, assistance.list('provider'));
router.patch('/assistance/:id', review, assistance.act('provider'));
router.get('/', review, applicationValidator.list, controller.getAllApplications);
router.get('/:id', review, controller.getApplication);
router.post('/:id/identity-selfie', review, controller.getIdentitySelfie);

router.patch('/:id/start-review', review, controller.startReview);
router.patch('/:id/require-interview', review, controller.requireInterview);
router.patch('/:id/approve', review, controller.approveApplication);
router.patch('/:id/reject', review, applicationValidator.reject, controller.rejectApplication);
router.patch('/:id/account', legacyProvider, controller.setProviderAccount);

router.patch('/:id/documents/:docId/approve', review, controller.approveDocument);
router.patch('/:id/documents/:docId/reject', review, applicationValidator.reject, controller.rejectDocument);
// Temporary presigned download URL for one document (browser fetches the file straight from R2)
router.get('/:id/documents/:docId/download-url', review, controller.getDocumentDownloadUrl);

// Interviews and practical exams (only while the application is interview_required)
router.post('/:id/interviews', interview, assessmentValidator.schedule('interviewType', 'interview'), interviews.schedule);
router.patch('/:id/interviews/:itemId', interview, assessmentValidator.update, interviews.update);
router.post('/:id/interviews/:itemId/reschedule', interview, interviews.reschedule);
router.patch('/:id/interviews/:itemId/reschedule-request', interview, assessmentValidator.reviewReschedule, interviews.reviewReschedule);

router.post('/:id/exams', legacyProvider, assessmentValidator.schedule('examType', 'practical exam'), exams.schedule);
router.patch('/:id/exams/:itemId', legacyProvider, assessmentValidator.update, exams.update);
router.post('/:id/exams/:itemId/reschedule', legacyProvider, exams.reschedule);

module.exports = router;
