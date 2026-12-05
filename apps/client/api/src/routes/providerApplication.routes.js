const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  createApplication,
  getApplicationStatus,
  getAssessments
} = require("../controllers/providerApplication.controller");

// Only authenticated providers can access application endpoints
router.use(authenticate, authorizeRoles("provider"));

router.get("/status", getApplicationStatus);
router.post("/submit", createApplication);
// Interviews and practical exams scheduled by the Admin (read-only)
router.get("/assessments", getAssessments);

module.exports = router;
