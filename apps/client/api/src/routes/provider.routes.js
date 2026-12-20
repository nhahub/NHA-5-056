const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  // Onboarding
  getProviderProfile,
  updateProviderProfile,
  getProviderApplication,
  saveProviderApplicationDraft,
  submitProviderApplication,
  listProviderDocuments,
  addProviderDocument,
  removeProviderDocument,
  listProviderAssessments,
  // Profile Photo
  generateProviderPhotoUploadUrl,
  completeProviderPhotoUpload,
  removeProviderPhoto,
  // Services
  listAvailableCatalogServices,
  requestServiceAccess,
  listProviderServices,
  editProviderService,
  publishProviderService,
  unpublishProviderService,
  // Bookings
  listProviderBookings,
  acceptProviderBooking,
  rejectProviderBooking,
  startProviderBooking,
  completeProviderBooking,
  cancelProviderBooking,
  proposeProviderBookingTime,
  // Requests & Offers
  listOpenMarketplaceRequests,
  getMarketplaceRequestDetail,
  sendOffer,
  listOwnOffers,
  withdrawOffer,
  // Balance
  getProviderBalance,
  getProviderLedger,
  createTopUpNotice
} = require("../controllers/provider.controller");
const visitVerificationController = require("../controllers/visitVerification.controller");

// All provider endpoints require authenticated provider
router.use(authenticate, authorizeRoles("provider"));
const simFinance=require('../services/paymentSimulation.service');
const simHandler=require('../utils/httpError').handle;
router.get('/wallet/simulation',simHandler(async(req,res)=>res.json({success:true,data:await simFinance.wallet(req.user.id)})));
router.get('/wallet/simulation/history',simHandler(async(req,res)=>res.json({success:true,data:await simFinance.history(req.user.id,'provider',req.query)})));
router.post('/wallet/simulation/withdraw',simHandler(async(req,res)=>res.json({success:true,data:await simFinance.withdraw(req.user.id,req.body||{})})));

// 1. Onboarding & Profile (Section 7)
router.get("/profile", getProviderProfile);
router.patch("/profile", updateProviderProfile);
router.post("/profile/photo/upload-url", generateProviderPhotoUploadUrl);
router.post("/profile/photo/complete", completeProviderPhotoUpload);
router.delete("/profile/photo", removeProviderPhoto);
router.get("/application", getProviderApplication);
router.put("/application", saveProviderApplicationDraft);
router.post("/application/submit", submitProviderApplication);
router.get("/documents", listProviderDocuments);
router.post("/documents", addProviderDocument);
router.delete("/documents/:id", removeProviderDocument);
router.get("/assessments", listProviderAssessments);

// 2. Services Management (Section 8)
router.get("/services/available", listAvailableCatalogServices);
router.post("/service-requests", requestServiceAccess);
router.get("/services", listProviderServices);
router.patch("/services/:id", editProviderService);
router.post("/services/:id/publish", publishProviderService);
router.post("/services/:id/unpublish", unpublishProviderService);

// 3. Bookings (Section 9)
router.get("/bookings", listProviderBookings);
router.get("/bookings/:id", require("../controllers/booking.controller").getBooking);
router.patch("/bookings/:id/accept", acceptProviderBooking);
router.patch("/bookings/:id/reject", rejectProviderBooking);
const { handle } = require("../utils/httpError");
const visitStage = (status) => handle(async (req, res) => {
  const data = await require("../services/booking.service").advanceBookingStatus(req.params.id, status, req.user.id, "provider");
  res.status(200).json({ success: true, data });
});
router.patch("/bookings/:id/on-the-way", visitStage("provider_on_the_way"));
router.patch("/bookings/:id/arrive", visitStage("arrived"));
router.patch("/bookings/:id/start", startProviderBooking);
router.post("/bookings/:id/visit-verification/start", visitVerificationController.verifyStart);
router.patch("/bookings/:id/complete", visitVerificationController.completeVisit);
router.get("/bookings/:id/visit-status", visitVerificationController.visitStatus);
router.patch("/bookings/:id/cancel", cancelProviderBooking);
router.post("/bookings/:id/propose-time", proposeProviderBookingTime);

// 4. Requests & Offers (Section 10)
router.get("/requests", listOpenMarketplaceRequests);
router.get("/requests/:id", getMarketplaceRequestDetail);
router.post("/requests/:id/offers", sendOffer);
router.get("/offers", listOwnOffers);
router.patch("/offers/:id/withdraw", withdrawOffer);

// 5. Balance & Commission (Section 12)
router.get("/balance", getProviderBalance);
router.get("/ledger", getProviderLedger);
router.post("/top-up-notices", createTopUpNotice);

module.exports = router;
