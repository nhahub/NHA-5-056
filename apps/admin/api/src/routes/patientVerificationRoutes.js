// Routes for reviewing patients' identity verifications: /api/v1/patient-verifications
// Every route needs a valid login and the 'patients' permission. Decisions do not ask for the password again
// (daily work, like the provider review); each one is in the audit log.

const express = require('express');
const controller = require('../controllers/patientVerificationController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const patientValidator = require('../validators/patientValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('Referrer-Policy','no-referrer');next();});
router.use(protect, requirePermission('patients'));

const assistance = require('../controllers/verificationAssistanceController');
router.get('/assistance', assistance.list('patient'));
router.patch('/assistance/:id', assistance.act('patient'));
router.get('/', patientValidator.listVerifications, controller.getAllVerifications);
router.get('/:id', controller.getVerification);
router.patch('/:id/approve', controller.approveVerification);
router.patch('/:id/reject', patientValidator.reject, controller.rejectVerification);

module.exports = router;
