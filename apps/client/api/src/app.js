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

app.set("trust proxy", 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
// Legacy only: documents uploaded before the move to R2 (files at /uploads/<userId>/<file>). New uploads go to R2.
app.use("/uploads", express.static(path.resolve(process.env.STORAGE_PATH || path.join(__dirname, "../storage/documents"))));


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
    message: err.type === "entity.parse.failed" ? "Invalid JSON request." : status >= 500 ? "Internal server error." : (err.message || "Internal server error.")
  });
});

const startServer = async () => {
  require("./utils/sessionPolicy").idleTimeoutMs();
  require("./services/token.service").getAccessTokenSecret();
  require("./services/token.service").parseDurationMs(process.env.JWT_ACCESS_EXPIRY || "15m");
  require("./services/token.service").parseDurationMs(process.env.JWT_REFRESH_EXPIRY || "7d");
  await connectDB();
  // Enforce unique conversation and message retry indexes before serving chat traffic.
  await Promise.all([require("./models/Conversation").createIndexes(), require("./models/ChatMessage").createIndexes(), require("./models/Rating").createIndexes(), require("./models/UserReport").createIndexes(), require("./models/SimulationTransaction").createIndexes()]);
  await seedInitialProfessions();
  // Reminders and expiry for direct requests, and cancelling unpaid bookings whose time came (once a minute).
  require("./services/requestTimers.service").start();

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
