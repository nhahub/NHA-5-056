'use strict';
const mongoose = require('mongoose');

// A photo or a voice note sent in the assistant chat. Private: only its owner can open it (GET /api/assistant/files/:id).
// Photos are stored re-encoded by the API (no location or other hidden data), voice notes as short mono WAV.
// Deleted after ASSISTANT_FILE_DAYS (default 7), and at once when the user starts a new chat.
const schema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: { type: String, enum: ['image', 'audio'], required: true },
    mediaType: { type: String, enum: ['image/jpeg', 'audio/wav'], required: true },
    data: { type: Buffer, required: true },
    size: { type: Number, required: true },
    width: { type: Number, default: null },
    height: { type: Number, default: null },
    durationMs: { type: Number, default: null },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'assistantfiles' }
);

schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.models.AssistantFile || mongoose.model('AssistantFile', schema);
