// Routes for reading the audit log: /api/v1/audit-logs
// Only the owner can read it.

const express = require('express');
const auditController = require('../controllers/auditController');
const { protect } = require('../middlewares/authenticate');
const { restrictTo } = require('../middlewares/authorize');
const auditValidator = require('../validators/auditValidator');

const router = express.Router();

router.get('/', protect, restrictTo('owner'), auditValidator.list, auditController.getAuditLogs);

module.exports = router;
