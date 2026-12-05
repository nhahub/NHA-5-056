// /api/v1/patient-requests (v3, read only): what patients asked for and the offers they received.
const express = require('express');
const controller = require('../controllers/patientRequestController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);
router.use(protect, requirePermission('services'));

router.get('/', controller.list);
router.get('/:id', controller.detail);

module.exports = router;
