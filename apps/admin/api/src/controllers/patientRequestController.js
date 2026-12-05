// Patient service requests over HTTP (v3, read only): services/patientRequestService.js.
const catchAsync = require('../utils/catchAsync');
const service = require('../services/patientRequestService');

exports.list = catchAsync(async (req, res) => {
  const { requests, total, page } = await service.list(req.query);
  res.status(200).json({ status: 'success', results: requests.length, total, page, data: { requests } });
});

exports.detail = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await service.detail(req.params.id) });
});
