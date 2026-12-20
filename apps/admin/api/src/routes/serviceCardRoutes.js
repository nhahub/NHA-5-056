// Route of the service cards monitor: /api/v1/service-cards (read only). Needs the 'services' permission.

const express = require('express');
const controller = require('../controllers/serviceCardController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validator = require('../validators/serviceAccessValidator');

const router = express.Router();

router.use(protect, requirePermission('services'));
router.get('/', validator.listCards, controller.getAllCards);

module.exports = router;
