const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  createBooking,
  getMyBookings,
  getBooking,
  cancelPatientBooking,
  rateBooking,
  answerTimeProposal
} = require("../controllers/booking.controller");
const visitVerificationController = require("../controllers/visitVerification.controller");

// Patient booking endpoints require authenticated patient
router.use(authenticate, authorizeRoles("patient"));

// v3: a booking is created only when a request is agreed (offer accepted / direct request accepted): /api/requests
router.post("/", (req, res) =>
  res.status(410).json({ success: false, code: "WORKFLOW_REMOVED", message: "Book through /api/requests (public or direct request)." })
);
router.get("/", getMyBookings);
router.get("/payments/history", require('../utils/httpError').handle(async(req,res)=>res.json({success:true,data:await require('../services/paymentSimulation.service').history(req.user.id,'patient',req.query)})));
router.post("/:id/payment", require('../utils/httpError').handle(async(req,res)=>{
  res.set("Cache-Control", "no-store");
  const body=req.body||{}; req.body={};
  const data=await require('../services/paymentSimulation.service').pay(req.user.id,req.params.id,body);
  res.json({success:true,data});
}));
router.get("/:id", getBooking);
router.post("/:id/visit-verification/start-challenge", visitVerificationController.generateStartCredentials);
router.get("/:id/visit-status", visitVerificationController.visitStatus);
router.post("/:id/report-problem", visitVerificationController.reportVisitProblem);
router.patch("/:id/cancel", cancelPatientBooking);
router.post("/:id/rating", rateBooking);
router.patch("/:id/time-proposal", answerTimeProposal);

module.exports = router;
