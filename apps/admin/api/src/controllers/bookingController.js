// The bookings monitor over HTTP (read only): services/bookingService.js. No address, phones masked.

const catchAsync = require('../utils/catchAsync');
const bookingService = require('../services/bookingService');

// GET /bookings?status=&source=&paymentStatus=&providerId=&patientId=&catalogId=&from=&to=&sort=&page=&limit=
exports.getAllBookings = catchAsync(async (req, res) => {
  const { bookings, total, page } = await bookingService.list(req.query);
  res.status(200).json({ status: 'success', results: bookings.length, total, page, data: { bookings } });
});

// GET /bookings/:id
exports.getBooking = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { booking: await bookingService.detail(req.params.id) } });
});
