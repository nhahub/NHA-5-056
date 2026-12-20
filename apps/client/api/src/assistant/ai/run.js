'use strict';
// One assistant answer: the model streams text and calls tools (several steps), the widget gets the text as it comes
// and a card for every tool result. If the first model fails before saying anything (quota, outage), the next model in
// AI_FALLBACK_MODELS answers instead.
const { modelChain, settings } = require('../config');
const { languageModel, loadAi } = require('./model');
const { buildInstructions } = require('./prompt');
const { buildTools } = require('../tools');
const files = require('../files');

/** Keep the last `turns` user turns (a turn starts at a user message, so a tool call never loses its result). */
function trimHistory(messages, turns, maxBytes) {
  const starts = messages.map((m, i) => (m?.role === 'user' ? i : -1)).filter((i) => i >= 0);
  let kept = starts.length > turns ? messages.slice(starts[starts.length - turns]) : messages.slice(starts[0] ?? messages.length);
  while (kept.length && Buffer.byteLength(JSON.stringify(kept)) > maxBytes) {
    const next = kept.findIndex((m, i) => i > 0 && m?.role === 'user');
    if (next <= 0) break;
    kept = kept.slice(next);
  }
  return kept;
}

const isAbort = (error, signal) => signal?.aborted || error?.name === 'AbortError';

/**
 * @param {object} options
 * @param {object} options.user        the signed-in user (Mongoose document)
 * @param {'patient'|'provider'} options.role
 * @param {'ar'|'en'} options.locale
 * @param {string} options.text        the user's message (may be empty when files are sent)
 * @param {object[]} [options.attachments] the user's photos / voice notes for this turn (AssistantFile, with bytes)
 * @param {object} options.context     the page context (data only)
 * @param {Array} options.history      the saved model messages
 * @param {string} options.conversationId
 * @param {{ send: Function }} options.stream
 * @param {AbortSignal} options.signal
 * @returns {Promise<{ text: string, cards: object[], modelMessages: object[], status: 'complete'|'stopped' }>}
 */
async function runTurn({ user, role, locale, text, attachments = [], context, history, conversationId, stream, signal }) {
  const ai = await loadAi();
  const config = settings();
  const chain = modelChain();
  const instructions = buildInstructions({ role, locale, user, context });
  // The saved history keeps file references; the model gets the bytes of the latest files back
  const kept = trimHistory(history || [], config.historyTurns, config.historyBytes);
  const stored = files.userMessage(text, attachments, { withData: false });
  const messages = [...(await files.hydrate(user._id, kept)), files.userMessage(text, attachments, { withData: true })];

  const cards = [];
  const turn = {
    conversationId,
    card(card) {
      cards.push(card);
      stream.send('card', { card });
    },
  };

  let answer = '';
  let lastError = null;
  for (let index = 0; index < chain.length; index += 1) {
    const target = chain[index];
    let produced = false;
    try {
      const model = await languageModel(target);
      const tools = buildTools({ ai, user, role, locale, turn });
      const result = ai.streamText({
        model,
        instructions,
        messages,
        tools,
        stopWhen: ai.isStepCount(config.maxSteps),
        reasoning: config.reasoning,
        maxOutputTokens: config.maxOutputTokens,
        // With a fallback model a quota error moves on at once instead of waiting to retry
        maxRetries: index < chain.length - 1 ? 0 : 1,
        abortSignal: signal,
        timeout: { totalMs: config.timeoutMs, toolMs: 15000 },
        // Errors are handled below (fallback model, one short log line); the SDK must not print them itself
        onError: () => {},
      });
      for await (const part of result.stream) {
        if (part.type === 'text-delta' && part.text) {
          produced = true;
          answer += part.text;
          stream.send('delta', { text: part.text });
        } else if (part.type === 'tool-call') {
          produced = true;
          stream.send('activity', { tool: part.toolName });
        } else if (part.type === 'error') {
          throw part.error;
        } else if (part.type === 'abort') {
          throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
        }
      }
      const responseMessages = await result.responseMessages;
      return { text: answer, cards, modelMessages: [...kept, stored, ...responseMessages], status: 'complete' };
    } catch (error) {
      if (isAbort(error, signal)) {
        // Stopped by the user: keep what was said so far
        const partial = answer ? [{ role: 'assistant', content: answer }] : [];
        return { text: answer, cards, modelMessages: [...kept, stored, ...partial], status: 'stopped' };
      }
      lastError = error;
      const status = error?.statusCode || error?.status || error?.lastError?.statusCode;
      console.error('Assistant model error:', target.provider, target.model, status || error?.name || 'Error');
      if (produced) break; // something was already shown: do not start over with another model
    }
  }
  throw Object.assign(lastError || new Error('No model available'), { assistantFailed: true, partial: { text: answer, cards } });
}

module.exports = { runTurn, trimHistory };
