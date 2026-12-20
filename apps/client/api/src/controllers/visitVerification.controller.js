"use strict";

const verificationService = require("../services/visitVerification.service");
const bookingService = require("../services/booking.service");

exports.generateStartCredentials = async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const data = await verificationService.generateStartCredentials(req.user.id, req.params.id, req.ip);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.verifyStart = async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const data = await verificationService.verifyStartCredentials(req.user.id, req.params.id, req.body, req.ip);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.completeVisit = async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const data = await bookingService.completeVisit(req.user.id, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.visitStatus = async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const data = await bookingService.getVisitStatus(req.user.id, req.params.id);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

exports.reportVisitProblem = async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    const data = await bookingService.reportVisitProblem(req.user.id, req.params.id, req.body?.reason);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
