// Reading the audit log over HTTP (owner only, see auditRoutes.js). The query lives in services/auditService.js.

const catchAsync = require('../utils/catchAsync');
const auditService = require('../services/auditService');

// GET /audit-logs?action=login.failed&actor=<staffId>&page=1&limit=20   (newest first)
exports.getAuditLogs = catchAsync(async (req, res) => {
  const { logs, total, page } = await auditService.list(req.query);
  res.status(200).json({ status: 'success', results: logs.length, total, page, data: { logs } });
});
