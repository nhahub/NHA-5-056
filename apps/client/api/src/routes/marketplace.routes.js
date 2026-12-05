// Routes for marketplace (Provider view: available requests, applications)
const express = require("express");
const marketplaceController = require("../controllers/marketplace.controller");
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");

const router = express.Router();

// All marketplace routes require authentication and provider role
router.use(authenticate);
router.use(authorizeRoles("provider"));

// GET /api/marketplace/requests - Available requests feed
router.get("/requests", marketplaceController.getAvailableRequests);

// GET /api/marketplace/requests/:id - Request detail (before applying)
router.get("/requests/:id", marketplaceController.getRequestDetail);

// POST /api/marketplace/requests/:id/apply - Apply to a request
router.post("/requests/:id/apply", marketplaceController.applyToRequest);

// GET /api/marketplace/applications - List provider's own applications
router.get("/applications", marketplaceController.getMyApplications);
router.get("/applications/:id", marketplaceController.getMyApplication);

module.exports = router;

