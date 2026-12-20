'use strict';
// Reads and atomic writes of a user's assistant conversation. Writes never rewrite the transcript: they push to it,
// so a confirmation and an answer can never overwrite each other.
const AssistantConversation = require('./models/AssistantConversation');
const AssistantAction = require('./models/AssistantAction');
const { settings } = require('./config');

const LOCK_MS = 90 * 1000;

const expiry = () => new Date(Date.now() + settings().retentionMs);

/** Take the user's conversation for one answer (creating it on first use). null while another answer is running. */
async function acquire(user, role) {
  const now = new Date();
  await AssistantConversation.updateOne(
    { userId: user._id },
    { $setOnInsert: { userId: user._id, role, messages: [], modelMessages: [], busyUntil: null, expiresAt: expiry() } },
    { upsert: true }
  ).catch((error) => {
    if (error?.code !== 11000) throw error; // two first messages at once: the other one created it
  });
  return AssistantConversation.findOneAndUpdate(
    { userId: user._id, $or: [{ busyUntil: null }, { busyUntil: { $lte: now } }] },
    { $set: { busyUntil: new Date(now.getTime() + LOCK_MS), role } },
    { returnDocument: 'after', projection: { modelMessages: 1, role: 1 } }
  ).lean();
}

const release = (userId) => AssistantConversation.updateOne({ userId }, { $set: { busyUntil: null } });

async function isBusy(userId) {
  return Boolean(await AssistantConversation.exists({ userId, busyUntil: { $gt: new Date() } }));
}

const entry = (role, text, cards = [], status = 'complete', attachments = []) => ({ role, text, cards, status, attachments, createdAt: new Date() });

/** Save one finished (or stopped) answer: both transcript lines, the new model context, and free the lock. */
async function saveTurn(userId, { userText, userAttachments = [], assistantText, cards, status, modelMessages }) {
  const { transcriptLimit } = settings();
  const result = await AssistantConversation.findOneAndUpdate(
    { userId },
    {
      $push: { messages: { $each: [entry('user', userText, [], 'complete', userAttachments), entry('assistant', assistantText, cards, status)], $slice: -transcriptLimit } },
      $set: { modelMessages, busyUntil: null, expiresAt: expiry() },
    },
    { returnDocument: 'after', projection: { messages: { $slice: -1 }, modelMessages: 0 } }
  ).lean();
  const saved = result?.messages?.[0];
  return saved ? String(saved._id) : null;
}

/** An answer that is not from the model (a confirmation result, the emergency notice). */
async function appendAssistant(userId, { text, cards = [], modelText, userText }) {
  const { transcriptLimit } = settings();
  const items = [...(userText ? [entry('user', userText)] : []), entry('assistant', text, cards)];
  const model = [...(userText ? [{ role: 'user', content: userText }] : []), ...(modelText ? [{ role: 'assistant', content: modelText }] : [])];
  const result = await AssistantConversation.findOneAndUpdate(
    { userId },
    {
      $push: { messages: { $each: items, $slice: -transcriptLimit }, ...(model.length ? { modelMessages: { $each: model } } : {}) },
      $set: { expiresAt: expiry() },
    },
    { returnDocument: 'after', projection: { messages: { $slice: -1 }, modelMessages: 0 } }
  ).lean();
  const saved = result?.messages?.[0];
  return saved ? { id: String(saved._id), role: 'assistant', text, cards, createdAt: saved.createdAt } : null;
}

/** The transcript for the widget. Confirmation cards show the action's current status (done, expired, ...). */
async function read(userId, limit = 40) {
  const conversation = await AssistantConversation.findOne({ userId }, { messages: { $slice: -limit }, busyUntil: 1 }).lean();
  if (!conversation) return { id: null, messages: [], busy: false };
  const actionIds = conversation.messages.flatMap((m) => (m.cards || []).filter((c) => c?.type === 'confirm' && c.actionId).map((c) => c.actionId));
  const actions = actionIds.length ? await AssistantAction.find({ _id: { $in: actionIds }, userId }).select('status expiresAt').lean() : [];
  const statusOf = new Map(actions.map((a) => [String(a._id), a.status === 'pending' && a.expiresAt <= new Date() ? 'expired' : a.status]));
  return {
    id: String(conversation._id),
    busy: Boolean(conversation.busyUntil && conversation.busyUntil > new Date()),
    messages: conversation.messages.map((m) => ({
      id: String(m._id),
      role: m.role,
      text: m.text || '',
      ...(m.attachments?.length ? { attachments: m.attachments } : {}),
      status: m.status || 'complete',
      createdAt: m.createdAt,
      cards: (m.cards || []).map((card) => (card?.type === 'confirm' ? { ...card, status: statusOf.get(card.actionId) || 'expired' } : card)),
    })),
  };
}

const reset = (userId) => AssistantConversation.updateOne({ userId }, { $set: { messages: [], modelMessages: [], busyUntil: null } });

const conversationIdOf = async (userId) => (await AssistantConversation.findOne({ userId }).select('_id').lean())?._id || null;

module.exports = { acquire, release, isBusy, saveTurn, appendAssistant, read, reset, conversationIdOf };
