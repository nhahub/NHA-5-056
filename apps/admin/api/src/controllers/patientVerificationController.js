// Patients' identity verifications over HTTP: the review queue, one submission, approve and reject.
// The rules live in services/patientVerificationService.js, the input checks in validators/patientValidator.js.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const patientVerificationService = require('../services/patientVerificationService');

const sendVerification = (res, verification) => res.status(200).json({ status: 'success', data: { verification } });

// GET /patient-verifications?status=pending&page=1&limit=20   (oldest first)
exports.getAllVerifications = catchAsync(async (req, res) => {
  const { verifications, total, page } = await patientVerificationService.list(req.query);
  res.status(200).json({ status: 'success', results: verifications.length, total, page, data: { verifications } });
});

// GET /patient-verifications/:id
exports.getVerification = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await patientVerificationService.detail(req.params.id) });
});

// PATCH /patient-verifications/:id/approve
exports.approveVerification = catchAsync(async (req, res) => {
  sendVerification(res, await patientVerificationService.approve(requestContext(req), req.params.id));
});

// PATCH /patient-verifications/:id/reject   body: { rejectionReason }
exports.rejectVerification = catchAsync(async (req, res) => {
  sendVerification(res, await patientVerificationService.reject(requestContext(req), req.params.id, req.body.rejectionReason, req.body.keepSlots));
});
