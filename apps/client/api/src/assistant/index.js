'use strict';
// The AI assistant module. app.js mounts `router` at /api/assistant and calls createIndexes() at start-up.
// Everything the assistant needs lives in this folder; set ASSISTANT_ENABLED=false to switch it off.
const router = require('./routes');

async function createIndexes() {
  await Promise.all([
    require('./models/AssistantConversation').createIndexes(),
    require('./models/AssistantAction').createIndexes(),
    require('./models/AssistantFile').createIndexes(),
  ]);
}

module.exports = { router, createIndexes };
