// Booking reads are handled here; lifecycle interventions are proxied to the Client API. No address, phones masked.

const catchAsync = require('../utils/catchAsync');
const bookingService = require('../services/bookingService');
const interventionService = require('../services/clientBookingInterventionService');
const auditService = require('../services/auditService');
const requestContext = require('../utils/requestContext');

// GET /bookings?status=&source=&paymentStatus=&providerId=&patientId=&catalogId=&from=&to=&sort=&page=&limit=
exports.getAllBookings = catchAsync(async (req, res) => {
  const { bookings, total, page } = await bookingService.list(req.query);
  res.status(200).json({ status: 'success', results: bookings.length, total, page, data: { bookings } });
});

// GET /bookings/:id
exports.getBooking = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { booking: await bookingService.detail(req.params.id) } });
});

exports.overrideVisitStart = catchAsync(async (req, res) => {
  const data = await interventionService.overrideVisitStart(req.params.id, req.staff._id, req.body.reason.trim());
  await auditService.record(requestContext(req), 'booking.visit_start_overridden', {
    target: req.params.id,
    targetModel: 'Booking',
    meta: { reason: req.body.reason.trim() },
  });
  res.status(200).json({ status: 'success', data });
});

exports.acknowledgeVisitReview = catchAsync(async (req, res) => {
  const note = req.body.note.trim();
  const data = await interventionService.acknowledgeVisitReview(req.params.id, req.staff._id, note);
  await auditService.record(requestContext(req), 'booking.visit_review_acknowledged', {
    target: req.params.id,
    targetModel: 'Booking',
    meta: { note },
  });
  res.status(200).json({ status: 'success', data });
});

exports.resolveVisitDispute = catchAsync(async (req, res) => {
  const { decision, reason } = req.body;
  const data = await interventionService.resolveVisitDispute(req.params.id, req.staff._id, decision, reason.trim());
  await auditService.record(requestContext(req), 'booking.visit_dispute_resolved', {
    target: req.params.id,
    targetModel: 'Booking',
    meta: { decision, reason: reason.trim() },
  });
  res.status(200).json({ status: 'success', data });
});
