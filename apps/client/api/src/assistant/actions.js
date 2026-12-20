'use strict';
// Changes the assistant prepares and the user confirms. The model's propose_* tools call createAction (nothing changes
// yet: a confirmation card is shown). The card's button calls confirm / cancel below, which run the same services the
// pages use, so every business rule (eligibility, lead time, working hours, ownership, transactions) still applies.
const mongoose = require('mongoose');
const AssistantAction = require('./models/AssistantAction');
const store = require('./store');
const { httpError } = require('../utils/httpError');
const { settings } = require('./config');
const { t } = require('./i18n');

const PURGE_MS = 7 * 24 * 60 * 60 * 1000;

// type -> how to run it, which sentence to show, where to go next
const EXECUTORS = {
  'patient.direct_request': {
    done: 'directRequest',
    run: (user, p) => require('../services/request.service').createDirectRequest(user._id, p.request),
    after: (result, p) => ({
      vars: { name: result?.provider?.fullName || p.providerName || '' },
      href: result?.request?._id ? `/patient/requests/${result.request._id}` : '/patient/requests',
      linkKey: 'request',
    }),
  },
  'patient.public_request': {
    done: 'publicRequest',
    run: (user, p) => require('../services/request.service').createServiceRequest(user._id, p.request),
    after: (result) => ({ href: result?.request?._id ? `/patient/requests/${result.request._id}` : '/patient/requests', linkKey: 'request' }),
  },
  'patient.cancel_booking': {
    done: 'cancelBooking',
    run: (user, p) => require('../services/booking.service').cancelBooking(user._id, p.bookingId, p.reason, 'patient'),
    after: (_, p) => ({ href: `/patient/bookings/${p.bookingId}`, linkKey: 'booking' }),
  },
  'patient.select_offer': {
    done: 'selectOffer',
    run: async (user, p) => {
      // Same order as POST /api/requests/:id/select: the patient must still be eligible at the moment of agreement
      await require('../services/request.service').checkPatientEligibility(user._id);
      return require('../services/marketplace.service').selectOffer(p.requestId, p.offerId, user._id);
    },
    after: (result, p) => {
      const bookingId = result?.booking?._id || result?.request?.bookingId;
      return bookingId ? { href: `/patient/bookings/${bookingId}`, linkKey: 'booking' } : { href: `/patient/requests/${p.requestId}`, linkKey: 'request' };
    },
  },
  'patient.cancel_request': {
    done: 'cancelRequest',
    run: (user, p) => require('../services/request.service').cancelRequest(p.requestId, user._id, p.reason),
    after: (_, p) => ({ href: `/patient/requests/${p.requestId}`, linkKey: 'request' }),
  },
  'provider.accept_direct': {
    done: 'acceptDirect',
    run: (user, p) => require('../services/directRequest.service').acceptDirectRequest(user, p.requestId, p.message ? { message: p.message } : {}),
    after: (result) => ({ href: result?.booking?.id ? `/provider/visits/${result.booking.id}` : '/provider/visits', linkKey: 'visit' }),
  },
  'provider.decline_direct': {
    done: 'declineDirect',
    run: (user, p) => require('../services/directRequest.service').declineDirectRequest(user, p.requestId, { reason: p.reason }),
    after: () => ({ href: '/provider/requests', linkKey: 'marketplace' }),
  },
  'provider.send_offer': {
    done: 'sendOffer',
    run: (user, p) =>
      require('../services/marketplace.service').applyToRequest(p.requestId, user._id, {
        price: p.price,
        durationMinutes: p.durationMinutes,
        availableDate: p.availableDate,
        availableTime: p.availableTime,
        ...(p.message ? { message: p.message } : {}),
      }),
    after: () => ({ href: '/provider/requests', linkKey: 'marketplace' }),
  },
  'provider.withdraw_offer': {
    done: 'withdrawOffer',
    run: (user, p) => require('../services/marketplace.service').withdrawOffer(p.offerId, user._id),
    after: () => ({ href: '/provider/requests', linkKey: 'marketplace' }),
  },
};

const TYPES = Object.keys(EXECUTORS);

/** Store a pending change and return its confirmation card. */
async function createAction({ user, role, conversationId, type, payload, card }) {
  if (!EXECUTORS[type] || !type.startsWith(`${role}.`)) throw httpError(400, 'Unknown action.', 'VALIDATION_ERROR');
  const now = Date.now();
  const { actionTtlMs } = settings();
  // A new proposal of the same kind replaces the one still waiting (the user changed their mind in the chat)
  await AssistantAction.updateMany({ userId: user._id, type, status: 'pending' }, { $set: { status: 'cancelled' } });
  const action = await AssistantAction.create({
    userId: user._id,
    conversationId,
    role,
    type,
    payload,
    expiresAt: new Date(now + actionTtlMs),
    purgeAt: new Date(now + PURGE_MS),
  });
  return { ...card, type: 'confirm', kind: type, actionId: String(action._id), status: 'pending', expiresAt: action.expiresAt.toISOString() };
}

const reasonOf = (error, locale) => (error?.statusCode && error.statusCode < 500 && error.message ? error.message : t(locale, 'errors.generic'));

/** Run a confirmed action. Answers { action, message }: the message is the assistant's reply to show. */
async function confirm(user, actionId, locale) {
  if (!mongoose.isValidObjectId(actionId)) throw httpError(404, 'Action not found.', 'NOT_FOUND');
  // While an answer is being written its result is not saved yet: confirming then could lose the order of events
  if (await store.isBusy(user._id)) throw httpError(409, t(locale, 'errors.busy'), 'ASSISTANT_BUSY');
  const now = new Date();
  const claimed = await AssistantAction.findOneAndUpdate(
    { _id: actionId, userId: user._id, status: 'pending', expiresAt: { $gt: now } },
    { $set: { status: 'executing' } },
    { returnDocument: 'after' }
  );
  if (!claimed) {
    const existing = await AssistantAction.findOne({ _id: actionId, userId: user._id }).select('status').lean();
    if (!existing) throw httpError(404, 'Action not found.', 'NOT_FOUND');
    if (existing.status === 'pending') {
      await AssistantAction.updateOne({ _id: actionId, status: 'pending' }, { $set: { status: 'expired' } });
      throw httpError(410, 'This confirmation expired. Ask the assistant again.', 'ACTION_EXPIRED');
    }
    throw httpError(409, 'This action was already handled.', 'ACTION_HANDLED', { details: { status: existing.status } });
  }

  const executor = EXECUTORS[claimed.type];
  let outcome;
  try {
    const result = await executor.run(user, claimed.payload);
    const after = executor.after(result, claimed.payload) || {};
    await AssistantAction.updateOne({ _id: claimed._id }, { $set: { status: 'done', result: { href: after.href || null } } });
    const text = t(locale, `done.${executor.done}`, after.vars);
    outcome = {
      status: 'done',
      text,
      card: { type: 'result', tone: 'success', text, link: after.href ? { label: t(locale, `links.${after.linkKey || 'dashboard'}`), href: after.href } : null },
    };
  } catch (error) {
    if (!(error?.statusCode < 500)) console.error('Assistant action failed:', claimed.type, error?.code || error?.name || 'Error');
    const reason = reasonOf(error, locale);
    await AssistantAction.updateOne({ _id: claimed._id }, { $set: { status: 'failed', error: { code: error?.code || 'FAILED', message: reason } } });
    const text = t(locale, 'done.failed', { reason });
    outcome = { status: 'failed', code: error?.code || 'FAILED', text, card: { type: 'result', tone: 'error', text, link: null } };
  }

  // Into the transcript (the widget) and the model's context (so the next answer knows what happened)
  const message = await store.appendAssistant(user._id, {
    text: '',
    cards: [outcome.card],
    modelText: `[${outcome.status === 'done' ? 'Confirmed and done' : 'Confirmed but failed'}: ${claimed.type}] ${outcome.text}`,
  });
  return {
    action: { id: String(claimed._id), status: outcome.status, code: outcome.code || null },
    message: message || { id: null, role: 'assistant', text: '', cards: [outcome.card], createdAt: new Date().toISOString() },
  };
}

async function cancel(user, actionId) {
  if (!mongoose.isValidObjectId(actionId)) throw httpError(404, 'Action not found.', 'NOT_FOUND');
  const updated = await AssistantAction.findOneAndUpdate(
    { _id: actionId, userId: user._id, status: 'pending' },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' }
  ).lean();
  if (!updated) {
    const existing = await AssistantAction.exists({ _id: actionId, userId: user._id });
    if (!existing) throw httpError(404, 'Action not found.', 'NOT_FOUND');
    throw httpError(409, 'This action was already handled.', 'ACTION_HANDLED');
  }
  return { action: { id: String(updated._id), status: 'cancelled' } };
}

/** Every waiting action of a user is dropped (new conversation). */
const cancelAll = (userId) => AssistantAction.updateMany({ userId, status: 'pending' }, { $set: { status: 'cancelled' } });

module.exports = { TYPES, EXECUTORS, createAction, confirm, cancel, cancelAll };
