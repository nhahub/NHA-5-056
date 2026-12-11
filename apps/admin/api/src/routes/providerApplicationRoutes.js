// Routes for reviewing provider applications: /api/v1/provider-applications
// Every route needs a valid login and the 'providers' permission (the owner always has it).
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

router.use(protect, requirePermission('providers'));

router.get('/', applicationValidator.list, controller.getAllApplications);
router.get('/:id', controller.getApplication);

router.patch('/:id/start-review', controller.startReview);
router.patch('/:id/require-interview', controller.requireInterview);
router.patch('/:id/approve', controller.approveApplication);
router.patch('/:id/reject', applicationValidator.reject, controller.rejectApplication);
router.patch('/:id/account', controller.setProviderAccount);

router.patch('/:id/documents/:docId/approve', controller.approveDocument);
router.patch('/:id/documents/:docId/reject', applicationValidator.reject, controller.rejectDocument);
// Temporary presigned download URL for one document (browser fetches the file straight from R2)
router.get('/:id/documents/:docId/download-url', controller.getDocumentDownloadUrl);

// Interviews and practical exams (only while the application is interview_required)
router.post('/:id/interviews', assessmentValidator.schedule('interviewType', 'interview'), interviews.schedule);
router.patch('/:id/interviews/:itemId', assessmentValidator.update, interviews.update);
router.post('/:id/interviews/:itemId/reschedule', interviews.reschedule);
router.patch('/:id/interviews/:itemId/reschedule-request', assessmentValidator.reviewReschedule, interviews.reviewReschedule);

router.post('/:id/exams', assessmentValidator.schedule('examType', 'practical exam'), exams.schedule);
router.patch('/:id/exams/:itemId', assessmentValidator.update, exams.update);
router.post('/:id/exams/:itemId/reschedule', exams.reschedule);

module.exports = router;
