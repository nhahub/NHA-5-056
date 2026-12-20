// /api/v1/patients: list, detail and account switch need 'patients'; the medical section also needs 'medical'.

const express = require('express');
const controller = require('../controllers/patientController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const patientValidator = require('../validators/patientValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

router.use(protect, requirePermission('patients'));

router.get('/', patientValidator.listPatients, controller.getAllPatients);
router.get('/:id', controller.getPatient);
router.get('/:id/medical', requirePermission('medical'), controller.getPatientMedical);
router.post('/:id/medical/review', requirePermission('medical'), controller.reviewPatientMedical);
router.patch('/:id/account', controller.setPatientAccount);

module.exports = router;
