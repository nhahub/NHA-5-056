const express = require("express");
const cors = require("cors");
const path = require("path");

require("dotenv").config({ path: path.join(__dirname, "../.env") });

if (process.platform === "win32" && process.env.NODE_ENV === "development") {
  require("node:dns").setServers(["8.8.8.8", "8.8.4.4"]);
}

const connectDB = require("./config/database");
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const documentRoutes = require("./routes/document.routes");
const providerApplicationRoutes = require("./routes/providerApplication.routes");
const internalReviewRoutes = require("./routes/internalReview.routes");
// v3: the v2 "provider-created services" workflow is gone (410); providers apply for catalog services instead
const { servicesGone, serviceRequestsGone } = require("./routes/legacyGone.routes");
const uploadRoutes = require("./routes/upload.routes");
const patientRoutes = require("./routes/patient.routes");
const providerWorkspaceRoutes = require("./routes/providerWorkspace.routes");
const providerRoutes = require("./routes/provider.routes");
const chatRoutes = require("./routes/chat.routes");
const catalogRoutes = require("./routes/catalog.routes");
const bookingRoutes = require("./routes/booking.routes");
const requestRoutes = require("./routes/request.routes");
const marketplaceRoutes = require("./routes/marketplace.routes");
const notificationRoutes = require("./routes/notification.routes");
const publicProviderRoutes = require("./routes/publicProvider.routes");
const { seedInitialProfessions } = require("./services/profile.service");

const app = express();

const { trustedProxy, corsOptions, apiSecurityHeaders } = require("./config/httpSecurity");
app.set("trust proxy", trustedProxy());
app.disable("x-powered-by");
app.use(apiSecurityHeaders);
app.use(cors(corsOptions()));
app.use(express.json());
// Legacy evidence is private. Never expose the storage directory as static content.
app.use("/uploads", require("./routes/legacyPrivateFiles.routes"));


// Existing Routes (preserved for full backward compatibility)
app.use("/api/auth", authRoutes);
app.use("/api/profiles", profileRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/provider-applications", providerApplicationRoutes);
app.use("/api/internal/reviews", internalReviewRoutes);
app.use("/api/services", servicesGone);
app.use("/api/service-requests", serviceRequestsGone);

// New Contract Routes
app.use("/api/uploads", uploadRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/provider", providerWorkspaceRoutes); // v3 first: it answers every path it knows
app.use("/api/provider", providerRoutes);
app.use("/api/catalog", catalogRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/marketplace", marketplaceRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/providers", publicProviderRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/feedback", require("./routes/feedback.routes"));

app.use("/api/community", require("./community/routes"));
// AI assistant for patients and providers (src/assistant). ASSISTANT_ENABLED=false turns it off.
app.use("/api/assistant", require("./assistant").router);

require("./config/operationalHealth").mountApiHealth(app, require("mongoose").connection);

// Health check / Test Route
app.get("/", (req, res) => {
  res.status(200).json({
    message: "TabibiGo Backend is Running!"
  });
});

// Central 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Resource not found."
  });
});

// Central error handler
app.use((err, req, res, next) => {
  // JSON parser errors can include raw card input. Never log parser bodies or messages.
  console.error("Unhandled Error:", err.code || err.type || err.name || "Error");
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    success: false,
    ...(err.code ? { code: err.code } : {}),
    ...(err.retryAfter ? { retryAfter: err.retryAfter } : {}),
    ...(status < 500 && typeof err.field === "string" ? { field: err.field } : {}),
    // what to fix after an automatic check (fixed codes only)
    ...require("./utils/checkErrors").publicCheckFields(err),
    // only fields a service marked as safe to show (publicDetails), never the raw error
    ...(status < 500 && err.publicDetails && typeof err.publicDetails === "object" && !Array.isArray(err.publicDetails) ? { details: err.publicDetails } : {}),
    message: err.type === "entity.parse.failed" ? "Invalid JSON request." : status >= 500 && !require("./utils/checkErrors").isCheckUnavailable(err) ? "Internal server error." : (err.message || "Internal server error.")
  });
});

const startServer = async () => {
  require("./utils/sessionPolicy").idleTimeoutMs();
  require("./services/token.service").getAccessTokenSecret();
  require("./services/token.service").parseDurationMs(process.env.JWT_ACCESS_EXPIRY || "15m");
  require("./services/token.service").parseDurationMs(process.env.JWT_REFRESH_EXPIRY || "7d");
  await connectDB();
  await Promise.all([require("./models/AuthRateCounter").createIndexes(), require("./models/RefreshToken").createIndexes()]);
  // Enforce unique conversation and message retry indexes before serving chat traffic.
  await Promise.all([require("./models/Conversation").createIndexes(), require("./models/ChatMessage").createIndexes(), require("./models/Rating").createIndexes(), require("./models/UserReport").createIndexes(), require("./models/SimulationTransaction").createIndexes(), require("./models/Notification").createIndexes()]);
  if (require("./services/patientCapturePolicy").cameraRequired()) {
    await require("./models/PatientCaptureSession").createIndexes();
  }
  await require('./models/EvidenceRetirement').createIndexes();
  if (process.env.VERIFICATION_ASSISTANCE_ENABLED === 'true') await require('./models/VerificationAssistance').createIndexes();
  await require('./assistant').createIndexes();
  await seedInitialProfessions();
  // Reminders and expiry for direct requests, and cancelling unpaid bookings whose time came (once a minute).
  require("./services/requestTimers.service").start();
  // Reminders before providers' documents and patients' ID cards expire (every 6 hours).
  require("./services/documentExpiryReminders.service").start();
  // Running visits: overrun reminder, long-open safety close, visits left by the old completion step.
  require("./services/visitWatchdog.service").start();
  // One line saying whether the automatic identity/document checks can run (they are required by default).
  require("./verification-ai/status").announce();

  const PORT = process.env.PORT || 5000;

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

// Export app for test suites
module.exports = { app, startServer };

// Auto-start when executed directly
if (require.main === module) {
  startServer();
}
