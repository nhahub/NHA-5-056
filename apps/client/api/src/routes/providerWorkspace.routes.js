const express = require("express");
const c = require("../controllers/providerWorkspace.controller");
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const { handleMemoryDocumentUpload } = require("../middleware/memoryUpload.middleware");

// /api/provider (v3). Mounted BEFORE the v2 provider router (routes/provider.routes.js): every path below answers
// here, so the v2 handlers of the same paths are never reached. Paths of the removed v2 workflow (providers creating
// and publishing their own services) answer 410 Gone.
const router = express.Router();
router.use(authenticate, authorizeRoles("provider"));

// verification center and availability
router.get("/verification", c.getVerification);
router.patch("/availability", c.setAvailability);
router.post("/interviews/:id/confirm", c.confirmInterview);
router.post("/interviews/:id/reschedule-request", c.rescheduleInterview);

// services: the official catalog the provider can apply for, and the approved ones
router.get("/services/available", c.availableServices);
router.get("/services/available/:catalogId", c.availableService);
router.post("/services/:catalogId/documents/:requirementKey/upload", handleMemoryDocumentUpload, c.uploadServiceDocument);
router.get("/services/approved", c.approvedServices);

// service applications (one per service, each with its own assessment)
router.get("/service-applications", c.myApplications);
router.post("/service-applications", c.apply);
router.get("/service-applications/:id", c.myApplication);
router.post("/service-applications/:id/documents/:requirementKey/replace", handleMemoryDocumentUpload, c.replaceApplicationDocument);
router.post("/service-applications/:id/documents/:requirementKey/upload", handleMemoryDocumentUpload, c.replaceApplicationDocument);
router.post("/service-applications/:id/info-response", c.infoResponse);
// practical assessment appointments
router.get("/practical-exams", c.myPracticalAssessments);
router.post("/practical-exams/:id/confirm", c.confirmPractical);
router.post("/practical-exams/:id/reschedule-request", c.reschedulePractical);

// deprecated online exams (410 Gone)
const removedOnline = c.gone("Online exams have been replaced by scheduled practical assessments (/api/provider/practical-exams).");
router.get("/online-exams", removedOnline);
router.get("/online-exams/attempts/:attemptId", removedOnline);
router.put("/online-exams/attempts/:attemptId/answers", removedOnline);
router.post("/online-exams/attempts/:attemptId/submit", removedOnline);
router.get("/online-exams/:applicationId", removedOnline);
router.post("/online-exams/:applicationId/start", removedOnline);

// patient requests matched to this provider, offers, direct requests
router.get("/requests", c.requests);
router.get("/requests/:id", c.request);
router.post("/requests/:id/offers", c.sendOffer);
router.get("/offers", c.offers);
router.patch("/offers/:id/withdraw", c.withdrawOffer);
router.get("/direct-requests", c.directRequests);
router.get("/direct-requests/:id", c.directRequest);
router.post("/direct-requests/:id/accept", c.acceptDirect);
router.post("/direct-requests/:id/decline", c.declineDirect);
router.post("/direct-requests/:id/counter", c.counterDirect);

// What the patient of an active booking shares for safe care (allergies, medications, mobility...). Private: only the
// provider of that booking, only while it is active, and only when the patient allows it.
router.get("/visits/:bookingId/care-info", async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const data = await require("../services/patientProfile.service").careInfoForProvider(req.user, req.params.bookingId);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

// v2: providers no longer create, edit or publish their own services
const removed = c.gone("Providers no longer create services: apply for a catalog service at /api/provider/service-applications.");
router.post("/service-requests", removed);
router.get("/services", c.approvedServices);
router.patch("/services/:id", removed);
router.post("/services/:id/publish", removed);
router.post("/services/:id/unpublish", removed);

module.exports = router;
