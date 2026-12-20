// Patient service requests over HTTP: create, list, detail, cancel
const requestService = require("../services/request.service");

/**
 * POST /api/requests
 * Create a new service request (Patient only)
 */
const createRequest = async (req, res, next) => {
  try {
    const result = await requestService.createServiceRequest(req.user.id, req.body);
    
    res.status(201).json({
      success: true,
      message: "Service request created successfully.",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/requests/direct
 * Ask one chosen provider for one of their approved services (Patient only)
 */
const createDirectRequest = async (req, res, next) => {
  try {
    const result = await requestService.createDirectRequest(req.user.id, req.body);
    res.status(201).json({
      success: true,
      message: "Direct request sent to the provider.",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/requests/:id/offers/:offerId/decline
 * Decline the chosen provider's counter-proposal on a direct request (Patient only)
 */
const declineOffer = async (req, res, next) => {
  try {
    const result = await require("../services/directRequest.service").declineCounterOffer(req.user.id, req.params.id, req.params.offerId);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/requests
 * List patient's own requests (filtered, paginated)
 */
const listRequests = async (req, res, next) => {
  try {
    const result = await requestService.listPatientRequests(req.user.id, req.query);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/requests/:id
 * Get request detail (Patient only - owner check)
 */
const getRequest = async (req, res, next) => {
  try {
    const result = await requestService.getRequestDetail(req.params.id, req.user.id);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/requests/:id/cancel
 * Cancel a request (Patient only, before assigned)
 */
const cancelRequest = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const request = await requestService.cancelRequest(req.params.id, req.user.id, reason);
    
    res.status(200).json({
      success: true,
      message: "Request cancelled successfully.",
      data: { request }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRequest,
  createDirectRequest,
  declineOffer,
  listRequests,
  getRequest,
  cancelRequest
};

