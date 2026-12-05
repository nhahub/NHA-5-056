const express = require("express");

// The v2 workflow v3 removed: providers creating / publishing their own services (/api/services) and the direct
// requests to those provider-made services (/api/service-requests). Every path answers 410 Gone with where to go.
// The data they created is kept (history); scripts/migrateServicesV3.js archives it.
const gone = (message) => {
  const router = express.Router();
  router.use((req, res) => res.status(410).json({ success: false, code: "WORKFLOW_REMOVED", message }));
  return router;
};

module.exports = {
  servicesGone: gone("Providers no longer create services. Browse the official catalog at /api/catalog/services."),
  serviceRequestsGone: gone("Requests now go through /api/requests (public or direct) and offers.")
};
