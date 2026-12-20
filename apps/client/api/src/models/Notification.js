const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    role: {
      type: String,
      enum: ["patient", "provider", "admin", "all"],
      default: "all"
    },
    type: {
      type: String,
      required: true,
      trim: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    body: {
      type: String,
      required: true,
      trim: true
    },
    titleEn: {
      type: String,
      trim: true
    },
    bodyEn: {
      type: String,
      trim: true
    },
    referenceType: {
      type: String,
      enum: ["booking", "request", "offer", "verification", "application", "topup", "system", "service_access", "service", "assessment", "interview", "report", "review", "community_post", null],
      default: null
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    },
    entityType: String,
    entityId: mongoose.Schema.Types.ObjectId,
    eventKey: String,
    isRead: {
      type: Boolean,
      default: false,
      index: true
    },
    readAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, updatedAt: -1, _id: -1 });
notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: "string" } } });

// Shared collection name (SCHEMA.md 4.15).
const Notification = mongoose.model("Notification", notificationSchema, "notifications");

module.exports = Notification;
