// /api/v1/service-categories (v3): staff with the services permission read them; the owner and super-admins edit them.
const express = require('express');
const controller = require('../controllers/serviceCategoryController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo } = require('../middlewares/authorize');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);
router.use(protect, requirePermission('services'));

const editors = restrictTo('owner', 'super-admin');

router.route('/').get(controller.list).post(editors, controller.create);
router.route('/:id').get(controller.get).patch(editors, controller.update);
router.patch('/:id/activate', editors, controller.activate);
router.patch('/:id/deactivate', editors, controller.deactivate);

module.exports = router;
