// Routes for reading patients: /api/v1/patients (list and detail only). Needs the 'patients' permission.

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

module.exports = router;
