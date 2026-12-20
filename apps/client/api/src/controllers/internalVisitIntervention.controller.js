"use strict";

const bookingService = require("../services/booking.service");

exports.overrideVisitStart = async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const data = await bookingService.transitionVerifiedVisit({
      bookingId: req.params.id,
      action: "start",
      method: "admin_review",
      adminId: req.adminId,
      reason: req.body?.reason
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.acknowledgeVisitReview = async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const data = await bookingService.acknowledgeVisitReview({
      bookingId: req.params.id,
      adminId: req.adminId,
      note: req.body?.note
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.resolveVisitDispute = async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const data = await bookingService.resolveVisitDispute({
      bookingId: req.params.id,
      adminId: req.adminId,
      decision: req.body?.decision,
      reason: req.body?.reason
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
