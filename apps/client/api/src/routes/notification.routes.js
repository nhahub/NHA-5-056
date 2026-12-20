const express = require("express");
const router = express.Router();
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");
const {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead, waitForChanges, changes
} = require("../controllers/notification.controller");

// All notification routes require authenticated user
router.use((req,res,next)=>{res.set("Cache-Control","private, no-store");next();}, authenticate, authorizeRoles("patient","provider"));
router.get("/changes", waitForChanges, authenticate, authorizeRoles("patient","provider"), changes);

router.get("/", listNotifications);
router.patch("/:id/read", markNotificationRead);
router.patch("/read-all", markAllNotificationsRead);

module.exports = router;
