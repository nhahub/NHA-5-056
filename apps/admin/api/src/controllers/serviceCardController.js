// The service cards monitor over HTTP (read only): services/serviceCardService.js.

const catchAsync = require('../utils/catchAsync');
const serviceCardService = require('../services/serviceCardService');

// GET /service-cards?status=&catalogId=&providerId=&page=1&limit=20   (newest first)
exports.getAllCards = catchAsync(async (req, res) => {
  const { cards, total, page } = await serviceCardService.list(req.query);
  res.status(200).json({ status: 'success', results: cards.length, total, page, data: { cards } });
});
