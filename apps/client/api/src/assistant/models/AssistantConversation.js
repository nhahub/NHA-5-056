'use strict';
const mongoose = require('mongoose');

// One assistant conversation per user (the widget's history). Two lists:
//   messages      what the widget shows: the user's words, the answers and their cards (capped)
//   modelMessages what the AI model gets back as context on the next turn (the last few turns, tool calls included)
// The whole document expires after ASSISTANT_RETENTION_DAYS without use.
const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, default: '' },
    cards: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // Photos and voice notes the user sent with this message ({ id, kind, mediaType, width, height, durationMs })
    attachments: { type: [mongoose.Schema.Types.Mixed], default: [] },
    status: { type: String, enum: ['complete', 'stopped', 'error'], default: 'complete' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    role: { type: String, enum: ['patient', 'provider'], required: true },
    messages: { type: [messageSchema], default: [] },
    modelMessages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // Only one answer at a time per user: set while a turn runs, cleared when it ends (or when it goes stale)
    busyUntil: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'assistantconversations', minimize: false }
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.AssistantConversation || mongoose.model('AssistantConversation', schema);
