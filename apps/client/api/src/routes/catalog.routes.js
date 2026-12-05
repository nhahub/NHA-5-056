const express = require("express");
const controller = require("../controllers/publicCatalog.controller");

// /api/catalog (public, v3): the official catalog the admin publishes.
const router = express.Router();

router.get("/provider-types", controller.providerTypes);
router.get("/provider-types/:id", controller.providerType);
router.get("/categories", controller.categories);
router.get("/services", controller.services);
router.get("/services/:idOrCode", controller.service);
router.get("/services/:idOrCode/providers", controller.serviceProviders);

// v2 names, kept for old clients: the same v3 data
router.get("/professions", controller.providerTypes);
router.get("/service-types", controller.services);

module.exports = router;
