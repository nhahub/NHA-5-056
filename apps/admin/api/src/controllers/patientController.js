// Patients over HTTP (services/patientService.js): list, detail, the private medical section (its own permission),
// a medical review, and suspending or reactivating the account.

const catchAsync = require('../utils/catchAsync');
const patientService = require('../services/patientService');
const requestContext = require('../utils/requestContext');

// GET /patients?identityStatus=&page=1&limit=20   (newest first)
exports.getAllPatients = catchAsync(async (req, res) => {
  const { patients, total, page } = await patientService.list(req.query);
  res.status(200).json({ status: 'success', results: patients.length, total, page, data: { patients } });
});

// GET /patients/:id
exports.getPatient = catchAsync(async (req, res) => {
  const patient = await patientService.detail(req.params.id, { canSeeMedical: req.staff.hasPermission('medical') });
  res.status(200).json({ status: 'success', data: { patient } });
});

// GET /patients/:id/medical   ('medical' permission; audited)
exports.getPatientMedical = catchAsync(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json({ status: 'success', data: await patientService.medical(requestContext(req), req.params.id) });
});

// POST /patients/:id/medical/review { note }   ('medical' permission; audited)
exports.reviewPatientMedical = catchAsync(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json({ status: 'success', data: await patientService.reviewMedical(requestContext(req), req.params.id, req.body || {}) });
});

// PATCH /patients/:id/account { active, reason }
exports.setPatientAccount = catchAsync(async (req, res) => {
  const patient = await patientService.setAccountActive(requestContext(req), req.params.id, req.body || {});
  res.status(200).json({ status: 'success', data: { patient } });
});
