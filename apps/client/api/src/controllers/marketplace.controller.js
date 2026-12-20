// Marketplace over HTTP: Provider feed, applications, offer comparison, selection
const marketplaceService = require("../services/marketplace.service");

/**
 * GET /api/marketplace/requests (Provider)
 * Get available requests feed for provider
 */
const getAvailableRequests = async (req, res, next) => {
  try {
    const result = await marketplaceService.getAvailableRequests(req.user.id, req.query);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketplace/requests/:id (Provider)
 * Get request detail before applying
 */
const getRequestDetail = async (req, res, next) => {
  try {
    const result = await marketplaceService.getRequestDetailForProvider(req.params.id, req.user.id);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/marketplace/requests/:id/apply (Provider)
 * Apply to a request (submit an offer)
 */
const applyToRequest = async (req, res, next) => {
  try {
    const result = await marketplaceService.applyToRequest(req.params.id, req.user.id, req.body);
    
    res.status(201).json({
      success: true,
      message: "Application submitted successfully.",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/marketplace/applications (Provider)
 * List provider's own applications
 */
const getMyApplications = async (req, res, next) => {
  try {
    const result = await marketplaceService.getMyApplications(req.user.id, req.query);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

const getMyApplication = async (req, res, next) => {
  try {
    const result = await marketplaceService.getMyApplication(req.user.id, req.params.id);
    res.status(200).json({ success: true, data: result });
  } catch (error) { next(error); }
};

/**
 * GET /api/requests/:id/offers (Patient)
 * Get all offers for a request (for comparison)
 */
const getRequestOffers = async (req, res, next) => {
  try {
    const result = await marketplaceService.getRequestOffers(req.params.id, req.user.id);
    
    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/requests/:id/select (Patient)
 * Select an offer (atomic transaction creates booking)
 */
const getRequestOffer = async (req, res, next) => {
  try {
    const result = await marketplaceService.getRequestOffers(req.params.id, req.user.id, req.params.offerId);
    res.status(200).json({ success: true, data: result });
  } catch (error) { next(error); }
};

const selectOffer = async (req, res, next) => {
  try {
    const { offerId } = req.body || {};
    
    if (!offerId) {
      const error = new Error("offerId is required.");
      error.statusCode = 400;
      error.code = "MISSING_OFFER_ID";
      throw error;
    }

    // The patient must still be eligible (complete profile + verified identity) at the moment of agreement.
    await require("../services/request.service").checkPatientEligibility(req.user.id);
    const result = await marketplaceService.selectOffer(req.params.id, offerId, req.user.id);
    
    res.status(result.replayed ? 200 : 201).json({
      success: true,
      message: result.replayed ? "Selection already recorded." : "Booking created successfully.",
      data: result
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAvailableRequests,
  getRequestDetail,
  applyToRequest,
  getMyApplications,
  getMyApplication,
  getRequestOffers,
  getRequestOffer,
  selectOffer
};

