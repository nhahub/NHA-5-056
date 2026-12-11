// Routes for patient service requests
const express = require("express");
const requestController = require("../controllers/request.controller");
const marketplaceController = require("../controllers/marketplace.controller");
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");

const router = express.Router();

// All request routes require authentication and patient role
router.use(authenticate);
router.use(authorizeRoles("patient"));

// POST /api/requests - Create a service request
router.post("/", requestController.createRequest);

// POST /api/requests/direct - Ask one chosen provider (public profile → service card)
router.post("/direct", requestController.createDirectRequest);

// GET /api/requests - List patient's requests
router.get("/", requestController.listRequests);

// GET /api/requests/:id - Get request detail
router.get("/:id", requestController.getRequest);

// GET /api/requests/:id/offers - Get offers for comparison (patient only)
router.get("/:id/offers", marketplaceController.getRequestOffers);
router.get("/:id/offers/:offerId", marketplaceController.getRequestOffer);

// POST /api/requests/:id/select - Select an offer (atomic booking creation); on a direct request: accept the
// provider's counter-proposal
router.post("/:id/select", marketplaceController.selectOffer);

// POST /api/requests/:id/offers/:offerId/decline - Decline the provider's counter-proposal (direct request)
router.post("/:id/offers/:offerId/decline", requestController.declineOffer);

// POST /api/requests/:id/cancel - Cancel a request
router.post("/:id/cancel", requestController.cancelRequest);

module.exports = router;

