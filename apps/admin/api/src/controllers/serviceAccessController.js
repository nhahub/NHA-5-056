// Provider service access over HTTP: the queue, one request, its practical exam, approve, reject and revoke.
// The rules live in services/serviceAccessService.js, the input checks in validators/serviceAccessValidator.js.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const serviceAccessService = require('../services/serviceAccessService');

const send = (res, statusCode, data) => res.status(statusCode).json({ status: 'success', data });

// GET /service-accesses?status=open&catalogId=&providerId=&page=1&limit=20
exports.getAllAccesses = catchAsync(async (req, res) => {
  const { accesses, total, page } = await serviceAccessService.list(req.query);
  res.status(200).json({ status: 'success', results: accesses.length, total, page, data: { accesses } });
});

// GET /service-accesses/:id
exports.getAccess = catchAsync(async (req, res) => {
  send(res, 200, await serviceAccessService.detail(req.params.id));
});

// POST /service-accesses/:id/exams
exports.scheduleExam = catchAsync(async (req, res) => {
  send(res, 201, { practicalExam: await serviceAccessService.scheduleExam(requestContext(req), req.params.id, req.body) });
});

// PATCH /service-accesses/:id/exams/:examId
exports.updateExam = catchAsync(async (req, res) => {
  const { id, examId } = req.params;
  send(res, 200, { practicalExam: await serviceAccessService.updateExam(requestContext(req), id, examId, req.body) });
});

// PATCH /service-accesses/:id/exams/:examId/complete
exports.completeExam = catchAsync(async (req, res) => {
  const { id, examId } = req.params;
  const { exam, access } = await serviceAccessService.completeExam(requestContext(req), id, examId, req.body);
  send(res, 200, { practicalExam: exam, access });
});

// PATCH /service-accesses/:id/exams/:examId/cancel
exports.cancelExam = catchAsync(async (req, res) => {
  const { id, examId } = req.params;
  send(res, 200, { practicalExam: await serviceAccessService.cancelExam(requestContext(req), id, examId) });
});

// PATCH /service-accesses/:id/approve   -> { access: { id, status }, card: { id, status } }
exports.approveAccess = catchAsync(async (req, res) => {
  send(res, 200, await serviceAccessService.approve(requestContext(req), req.params.id));
});

// PATCH /service-accesses/:id/reject   body: { rejectionReason }
exports.rejectAccess = catchAsync(async (req, res) => {
  send(res, 200, { access: await serviceAccessService.reject(requestContext(req), req.params.id, req.body.rejectionReason) });
});

// PATCH /service-accesses/:id/revoke   body: { revocationReason, currentPassword }
exports.revokeAccess = catchAsync(async (req, res) => {
  send(res, 200, { access: await serviceAccessService.revoke(requestContext(req), req.params.id, req.body.revocationReason) });
});
