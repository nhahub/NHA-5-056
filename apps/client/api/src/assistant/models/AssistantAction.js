'use strict';
const mongoose = require('mongoose');

// A change the assistant prepared and the user still has to confirm with the button on its card.
// The model can only create these; it never runs them. Confirming runs the same service the page uses.
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'AssistantConversation', required: true },
    role: { type: String, enum: ['patient', 'provider'], required: true },
    type: { type: String, required: true },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['pending', 'executing', 'done', 'failed', 'cancelled', 'expired'], default: 'pending' },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    error: { code: String, message: String },
    // The card can be confirmed until then
    expiresAt: { type: Date, required: true },
    // The record itself is removed a week later
    purgeAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'assistantactions' }
);

schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.AssistantAction || mongoose.model('AssistantAction', schema);
