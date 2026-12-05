// /api/v1/online-exams (v3): the online exam builder and the attempts. Staff with the services permission read,
// preview and grade; the owner and super-admins build, publish and archive exams.
const express = require('express');
const controller = require('../controllers/onlineExamController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo } = require('../middlewares/authorize');
const validator = require('../validators/onlineExamValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'attemptId', 'questionId'].forEach((param) => router.param(param, checkIdParam));
router.use(protect, requirePermission('services'));

const editors = restrictTo('owner', 'super-admin');

// attempts & question-bank first, so static segments are never read as an exam id
router.get('/attempts', validator.attempts, controller.attempts);
router.get('/attempts/:attemptId', controller.attempt);
router.patch('/attempts/:attemptId/grade', validator.grade, controller.grade);
router.patch('/attempts/:attemptId/release', controller.releaseAttempt);

router.route('/question-bank').get(validator.bankList, controller.bankList).post(editors, validator.bankCreate, controller.bankCreate);
router.route('/question-bank/:questionId').patch(editors, validator.bankUpdate, controller.bankUpdate);
router.patch('/question-bank/:questionId/archive', editors, controller.bankArchive);

router.route('/').get(validator.list, controller.list).post(editors, validator.create, controller.create);
router.route('/:id').get(controller.get).patch(editors, validator.update, controller.update);
router.get('/:id/preview', controller.preview);
router.patch('/:id/publish', editors, controller.publish);
router.patch('/:id/archive', editors, controller.archive);

module.exports = router;
