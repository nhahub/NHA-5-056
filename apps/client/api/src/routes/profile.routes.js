const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  completePatientProfile,
  completeProviderProfile,
  getMyProfile,
  updateMyProfile,
  listProfessions
} = require("../controllers/profile.controller");
const { handleAvatarUpload } = require("../middleware/avatarUpload.middleware");
const { uploadMyPhoto, servePhoto } = require("../controllers/providerPhoto.controller");

// Public or authenticated list of active professions
router.get("/professions", listProfessions);

// Public: a provider's photo (redirects to a short-lived R2 link). Used by the app, the Admin and the public page.
router.get("/photo/:profileId", servePhoto);

// A patient's photo: the patient, or a provider who has a booking with them (404 for everyone else).
// Redirects to a short-lived R2 link; never cached by shared caches.
router.get("/patient-photo/:profileId", authenticate, async (req, res, next) => {
  try {
    const url = await require("../services/patientProfile.service").photoLink(req.user, req.params.profileId);
    res.set("Cache-Control", "private, max-age=300");
    return res.redirect(302, url);
  } catch (error) {
    return next(error);
  }
});

// Protected Profile Endpoints
router.get("/me", authenticate, getMyProfile);
router.put("/me", authenticate, updateMyProfile);
// Provider profile photo (multipart field "photo", JPEG/PNG/WebP, max 5 MB)
router.post("/me/photo", authenticate, authorizeRoles("provider"), handleAvatarUpload, uploadMyPhoto);

// Specific creation endpoints
router.post("/patient", authenticate, authorizeRoles("patient"), completePatientProfile);
router.post("/provider", authenticate, authorizeRoles("provider"), completeProviderProfile);

module.exports = router;
