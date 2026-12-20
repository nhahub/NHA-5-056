const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  getPatientProfile,
  updatePatientProfile,
  updatePatientMedical,
  uploadPatientPhoto,
  removePatientPhoto,
  getPatientVerifications,
  submitPatientVerification
} = require("../controllers/patient.controller");
const { handleAvatarUpload } = require("../middleware/avatarUpload.middleware");

// All patient endpoints require authenticated patient
router.use(authenticate, authorizeRoles("patient"));

router.get("/profile", getPatientProfile);
router.patch("/profile", updatePatientProfile);
router.put("/profile/medical", updatePatientMedical);
router.post("/profile/photo", handleAvatarUpload, uploadPatientPhoto);
router.delete("/profile/photo", removePatientPhoto);

router.use("/verification", (req,res,next)=>{require("../utils/privateLocalFile").privateHeaders(res);next();});
router.use("/verification/capture", require("./patientCapture.routes"));
router.get("/verification", getPatientVerifications);
router.post("/verification", submitPatientVerification);

// Personalized recommendations: services and providers that fit the patient's needs and location, with reasons
const matching = require("../services/matching.service");
const { handle, pageOf } = require("../utils/httpError");
router.post("/verification/ai/withdraw", handle(async (req, res) => {
  await require("../verification-ai/privacy").withdraw(req.user);
  res.json({ success: true });
}));
router.get("/recommendations", handle(async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  res.json({ success: true, data: await matching.recommendationsFor(req.user) });
}));
// The providers of one service, ranked for this patient (filters: governorate, area, providerTypeId, minRating,
// minExperience, available; sort: best_match | nearest | rating | experience)
router.get("/services/:idOrCode/providers", handle(async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const { items, total, page, limit, sort } = await matching.rankServiceProviders(req.user, req.params.idOrCode, req.query);
  res.json({ success: true, data: { providers: items, sort }, total, page, limit });
}));

// The provider directory ranked for this patient (same filters as above, plus q: a name search)
router.get("/providers", handle(async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  const { items, total, page, limit, sort } = await matching.rankDirectory(req.user, req.query);
  res.json({ success: true, data: { providers: items, sort }, total, page, limit });
}));

// The reviews this patient wrote (any visibility: the patient sees their own words and whether they are published)
router.get("/reviews", handle(async (req, res) => {
  const Rating = require("../models/Rating");
  const { page, limit, skip } = pageOf(req.query);
  const filter = { patientUserId: req.user._id };
  const [rows, total] = await Promise.all([
    Rating.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit)
      .populate({ path: "providerProfileId", select: "fullName photoUrl" })
      .populate({ path: "bookingId", select: "catalogId scheduledAt", populate: { path: "catalogId", select: "nameAr nameEn" } })
      .lean(),
    Rating.countDocuments(filter)
  ]);
  res.set("Cache-Control", "private, no-store");
  res.json({
    success: true,
    data: {
      reviews: rows.map((row) => ({
        id: row._id,
        stars: row.stars,
        comment: row.comment || "",
        visibility: row.visibility || "published",
        createdAt: row.createdAt,
        bookingId: row.bookingId?._id || row.bookingId || null,
        scheduledAt: row.bookingId?.scheduledAt || null,
        service: row.bookingId?.catalogId ? { nameAr: row.bookingId.catalogId.nameAr, nameEn: row.bookingId.catalogId.nameEn } : null,
        provider: row.providerProfileId ? { id: row.providerProfileId._id, fullName: row.providerProfileId.fullName, photoUrl: row.providerProfileId.photoUrl || null } : null
      })),
      total,
      page,
      limit
    }
  });
}));

const follows = require('../controllers/follow.controller');
router.get('/following', follows.following);
router.get('/following/status', follows.states);
router.put('/following/:providerId', follows.follow);
router.delete('/following/:providerId', follows.unfollow);

module.exports = router;
