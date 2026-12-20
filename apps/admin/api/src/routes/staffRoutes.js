// Routes for managing staff accounts: /api/v1/staff
// Only the owner and super-admins get in, and every change asks for the current password again.

const express = require('express');
const staffController = require('../controllers/staffController');
const { protect } = require('../middlewares/authenticate');
const { restrictTo, reauthenticate, requirePermission } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const staffValidator = require('../validators/staffValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);

// Only the owner and super-admins may manage staff
router.use(protect, restrictTo('owner', 'super-admin'));

// Every change asks for the current password again (and limits wrong guesses)
const sensitive = [reauthLimiter, reauthenticate];

router
  .route('/')
  .get(staffValidator.list, staffController.getAllStaff)
  .post(requirePermission('staff_create_admin'), sensitive, staffValidator.create, staffController.createStaff);
router.get('/:id', staffController.getStaff);
router.patch('/:id/permissions', sensitive, staffValidator.permissions, staffController.updatePermissions);
router.patch('/:id/role', sensitive, staffValidator.role, staffController.updateRole);
router.patch('/:id/deactivate', sensitive, staffController.deactivateStaff);
router.patch('/:id/reactivate', sensitive, staffController.reactivateStaff);
router.patch('/:id/mfa/reset', sensitive, staffController.resetMfa);

module.exports = router;
