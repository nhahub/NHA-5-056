const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  getPatientProfile,
  updatePatientProfile,
  getPatientVerifications,
  submitPatientVerification
} = require("../controllers/patient.controller");

// All patient endpoints require authenticated patient
router.use(authenticate, authorizeRoles("patient"));

router.get("/profile", getPatientProfile);
router.patch("/profile", updatePatientProfile);

router.get("/verification", getPatientVerifications);
router.post("/verification", submitPatientVerification);

const follows = require('../controllers/follow.controller');
router.get('/following', follows.following);
router.get('/following/status', follows.states);
router.put('/following/:providerId', follows.follow);
router.delete('/following/:providerId', follows.unfollow);

module.exports = router;
