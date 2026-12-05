const express = require("express");
const controller = require("../controllers/publicCatalog.controller");

// /api/providers (public, v3): search approved providers, read one public profile, reviews, and the
// minimal sitemap list. No authentication required; no private data is ever returned.
const router = express.Router();

// Must come before /:id so "public" is not mistaken for an ObjectId
router.get("/public", controller.publicProviders);

router.get("/", controller.searchProviders);
router.get("/:id", controller.publicProvider);
router.get("/:id/reviews", controller.providerReviews);

module.exports = router;
