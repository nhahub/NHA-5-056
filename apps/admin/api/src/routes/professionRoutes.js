// /api/v1/professions: provider types (v3). Any logged-in staff reads them; the owner and super-admins change them.
const express = require('express');
const controller = require('../controllers/professionController');
const { protect } = require('../middlewares/authenticate');
const { restrictTo } = require('../middlewares/authorize');
const professionValidator = require('../validators/professionValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
router.param('id', checkIdParam);
router.use(protect);

const editors = restrictTo('owner', 'super-admin');

router
  .route('/')
  .get(professionValidator.list, controller.getAllProfessions)
  .post(editors, professionValidator.create, controller.createProfession);

router
  .route('/:id')
  .get(controller.getProfession)
  .patch(editors, professionValidator.update, controller.updateProfession);

router.patch('/:id/activate', editors, controller.activateProfession);
router.patch('/:id/deactivate', editors, controller.deactivateProfession);

module.exports = router;
