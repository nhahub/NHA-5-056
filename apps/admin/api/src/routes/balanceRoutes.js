// Routes for provider balances: /api/v1/balance
// Every route needs a valid login and the 'balance' permission. Recording a top-up, recording one directly and an
// adjustment move money: they ask for the password again. Adjustments and the reconciliation are for the owner and
// super-admins only.

const express = require('express');
const controller = require('../controllers/balanceController');
const { protect } = require('../middlewares/authenticate');
const { requirePermission, restrictTo, reauthenticate } = require('../middlewares/authorize');
const { reauthLimiter } = require('../middlewares/rateLimiters');
const validator = require('../validators/balanceValidator');
const { checkIdParam } = require('../validators/common');

const router = express.Router();
['id', 'providerId'].forEach((param) => router.param(param, checkIdParam));

router.use(protect, requirePermission('balance'));
const movesMoney = [reauthLimiter, reauthenticate];
const seniors = restrictTo('owner', 'super-admin');

router.get('/providers', validator.listProviders, controller.getProviders);
router.get('/providers/:providerId', controller.getProvider);
router.post('/providers/:providerId/adjustments', seniors, movesMoney, validator.adjustment, controller.adjust);

router.get('/ledger', validator.ledger, controller.getLedger);

router.get('/top-ups', validator.listTopups, controller.getTopups);
router.post('/top-ups', movesMoney, validator.recordDirect, controller.recordDirect);
router.get('/top-ups/:id', controller.getTopup);
router.patch('/top-ups/:id/record', movesMoney, validator.record, controller.recordTopup);
router.patch('/top-ups/:id/reject', validator.rejectTopup, controller.rejectTopup);

router.get('/reconciliation', seniors, controller.getReconciliation);

module.exports = router;
