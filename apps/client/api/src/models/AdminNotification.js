const mongoose = require("mongoose");

// Shared `adminnotifications` collection written by the Client API when providers submit
// or resubmit Service Applications and read by the Admin API notification bell.
const adminNotificationSchema = new mongoose.Schema(
  {
    staffId: { type: mongoose.Schema.Types.ObjectId, default: null },
    permission: { type: String, trim: true, default: "services" },
    type: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    titleAr: { type: String, trim: true },
    body: { type: String, required: true, trim: true },
    bodyAr: { type: String, trim: true },
    entityType: { type: String, trim: true, default: "service_access" },
    entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess", default: null },
    providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", default: null },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog", default: null },
    link: { type: String, trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed },
    eventKey: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    readBy: { type: [mongoose.Schema.Types.ObjectId], default: [] }
  },
  { timestamps: true }
);

adminNotificationSchema.index({ createdAt: -1 });
adminNotificationSchema.index({ permission: 1, isRead: 1, createdAt: -1 });
adminNotificationSchema.index({ permission: 1, staffId: 1, createdAt: -1 });
adminNotificationSchema.index({ eventKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("AdminNotification", adminNotificationSchema, "adminnotifications");
