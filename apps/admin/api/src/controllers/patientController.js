// Patients over HTTP: a read-only list and a detail (services/patientService.js). No edit, no deactivate.

const catchAsync = require('../utils/catchAsync');
const patientService = require('../services/patientService');

// GET /patients?identityStatus=&page=1&limit=20   (newest first)
exports.getAllPatients = catchAsync(async (req, res) => {
  const { patients, total, page } = await patientService.list(req.query);
  res.status(200).json({ status: 'success', results: patients.length, total, page, data: { patients } });
});

// GET /patients/:id
exports.getPatient = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { patient: await patientService.detail(req.params.id) } });
});
