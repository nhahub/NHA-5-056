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
router.use((req,res,next)=>{require("../utils/privateLocalFile").privateHeaders(res);next();});

router.get("/status", getApplicationStatus);
const identity = require('../services/providerIdentityCapture.service');
const { handle } = require('../utils/httpError');
router.post('/identity/ai/withdraw', handle(async (req,res) => {
  await require('../verification-ai/privacy').withdraw(req.user);
  res.json({success:true});
}));
router.get('/identity/summary', handle(async (req,res) => {res.set('Cache-Control','private, no-store');res.json({success:true,data:await identity.summary(req.user._id)});}));
router.use('/identity/capture', require('./patientCapture.routes').captureRouter(identity));
router.post("/submit", createApplication);
// Interviews and practical exams scheduled by the Admin (read-only)
router.get("/assessments", getAssessments);

module.exports = router;
