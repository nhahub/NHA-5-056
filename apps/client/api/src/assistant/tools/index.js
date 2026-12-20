'use strict';
// The tools the model may call, built for one user and one answer. Every tool reads through the existing services
// with the signed-in user's id (never an id the model chose for the user), shows its result as a card, and returns a
// short summary to the model. Errors go back to the model as { error } so it can explain them; they never crash a turn.
const { z } = require('zod');
const shared = require('./shared');
const patient = require('./patient');
const provider = require('./provider');

// Dates and ObjectIds become plain strings; undefined goes away
const plain = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)));

function toolError(error) {
  if (error?.statusCode && error.statusCode < 500) {
    return { error: { code: error.code || 'NOT_ALLOWED', message: error.message, ...(error.details ? { details: plain(error.details) } : {}) } };
  }
  console.error('Assistant tool failed:', error?.code || error?.name || 'Error');
  return { error: { code: 'TOOL_FAILED', message: 'This step failed on the server. Apologize in one sentence and suggest trying again or using the page.' } };
}

/**
 * @param {{ ai: object, user: object, role: 'patient'|'provider', locale: 'ar'|'en', turn: { conversationId, card: Function } }} options
 */
function buildTools({ ai, user, role, locale, turn }) {
  const define = (name, { description, input, run }) => [
    name,
    ai.tool({
      description,
      inputSchema: input,
      execute: async (args) => {
        try {
          return plain(await run(args));
        } catch (error) {
          return toolError(error);
        }
      },
    }),
  ];
  const kit = { z, define, user, role, locale, turn };
  return Object.fromEntries([...shared.tools(kit), ...(role === 'patient' ? patient.tools(kit) : provider.tools(kit))]);
}

module.exports = { buildTools, toolError };
