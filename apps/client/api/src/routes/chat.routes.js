const express = require("express");
const controller = require("../controllers/chat.controller");
const { authenticate, authorizeRoles } = require("../middleware/auth.middleware");

// /api/chat (v3): the patient <-> provider conversation of each confirmed booking. Polled by the web.
const router = express.Router();
router.use((req,res,next)=>{res.set("Cache-Control","private, no-store");next();});
router.use(authenticate, authorizeRoles("patient", "provider"));
// Recheck the real session after waiting, before returning even the content-free change cursor.
router.get("/changes", controller.waitForChanges, authenticate, authorizeRoles("patient", "provider"), controller.changes);

router.get("/conversations", controller.conversations);
router.get("/unread-count", controller.unread);
router.get("/by-booking/:bookingId", controller.byBooking);
router.get("/conversations/:id", controller.conversation);
router.get("/conversations/:id/messages", controller.messages);
router.post("/conversations/:id/messages", controller.send);
router.post("/conversations/:id/read", controller.read);
router.post("/conversations/:id/delivered", controller.delivered);

module.exports = router;
