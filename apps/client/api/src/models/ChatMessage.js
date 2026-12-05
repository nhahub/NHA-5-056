const mongoose = require("mongoose");

// Booking-scoped messages. Receipt timestamps are written only by the authenticated recipient.
const chatMessageSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    senderRole: { type: String, enum: ["patient", "provider", "system"], required: true },
    body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
    clientMessageId: { type: String },
    // New messages use a booking-serialized ordinal. Existing rows keep their ObjectId ordering.
    sequence: { type: Number, min: 1 },
    deliveredAt: { type: Date, default: null },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);

chatMessageSchema.index({ conversationId: 1, _id: 1 });
chatMessageSchema.index({ conversationId: 1, sequence: 1, _id: 1 });

chatMessageSchema.index({ conversationId: 1, senderUserId: 1, clientMessageId: 1 }, { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } });
chatMessageSchema.index({ conversationId: 1, senderRole: 1, readAt: 1 });

module.exports = mongoose.model("ChatMessage", chatMessageSchema, "chatmessages");
