// In-app notifications (SCHEMA.md 4.15): one row per notification, shown by the Client web (the bell).
// The Admin API only INSERTS rows (through services/notificationService.js). eventKey makes each event happen once.

const mongoose = require('mongoose');
const { NOTIFICATION_TYPES, NOTIFICATION_ENTITY_TYPES } = require('../constants');

const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // the recipient
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, maxlength: 140 },
    body: { type: String, required: true, maxlength: 500 },
    titleEn: { type: String, trim: true, maxlength: 140 },
    bodyEn: { type: String, trim: true, maxlength: 500 },
    entityType: { type: String, enum: NOTIFICATION_ENTITY_TYPES },
    entityId: mongoose.Schema.Types.ObjectId,
    eventKey: String,
    readAt: Date, // set by the Client API only
  },
  { timestamps: true, versionKey: false }
);

notificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: 'string' } } });

module.exports = mongoose.model('Notification', notificationSchema, 'notifications');
