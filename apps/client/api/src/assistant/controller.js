'use strict';
// HTTP handlers for /api/assistant. The message endpoint answers with Server-Sent Events (stream.js).
const { handle, httpError } = require('../utils/httpError');
const config = require('./config');
const guard = require('./guard');
const store = require('./store');
const actions = require('./actions');
const { openStream } = require('./stream');
const { t } = require('./i18n');
const files = require('./files');

// GET /api/assistant/status: the widget shows itself only when this says enabled
const status = handle(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const reason = config.unavailableReason();
  res.json({ success: true, data: { enabled: !reason, ...(reason ? { reason } : {}), files: config.fileKinds() } });
});

const requireEnabled = (req, res, next) => {
  const reason = config.unavailableReason();
  if (reason) return next(httpError(503, 'The assistant is not available right now.', 'ASSISTANT_UNAVAILABLE', { details: { reason } }));
  return next();
};

// Photos and voice notes: on unless ASSISTANT_FILES=false, and only with models that can read them. Own rate limit.
const requireFiles = handle(async (req, res, next) => {
  if (!config.fileKinds().length) throw httpError(403, 'Photos and voice notes are not available right now.', 'ASSISTANT_FILES_OFF');
  await guard.rateLimitFiles(req.user._id, config.settings());
  next();
});

// POST /api/assistant/files  multipart "file" (a photo or a WAV voice note) -> { id, kind, ... }
const uploadFile = handle(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const saved = await files.save(req.user._id, req.file, config.fileKinds());
  res.status(201).json({ success: true, data: saved });
});

// GET /api/assistant/files/:id  the owner's own photo or voice note, never anyone else's
const getFile = handle(async (req, res) => {
  const file = await files.open(req.user._id, req.params.id);
  if (!file) throw httpError(404, 'File not found.', 'NOT_FOUND');
  res.set({
    'Content-Type': file.mediaType,
    'Content-Length': String(file.data.length),
    'Cache-Control': 'private, max-age=86400, immutable',
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  res.end(file.data);
});

// GET /api/assistant/conversation: the saved transcript (last 40 messages)
const conversation = handle(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json({ success: true, data: await store.read(req.user._id) });
});

// DELETE /api/assistant/conversation: start over (waiting confirmations are dropped)
const resetConversation = handle(async (req, res) => {
  if (await store.isBusy(req.user._id)) throw httpError(409, t(req.body?.locale, 'errors.busy'), 'ASSISTANT_BUSY');
  await Promise.all([store.reset(req.user._id), actions.cancelAll(req.user._id), files.removeAll(req.user._id)]);
  res.json({ success: true, data: { reset: true } });
});

const failureText = (error, locale) => (/timeout/i.test(`${error?.name} ${error?.message}`) ? t(locale, 'errors.timeout') : t(locale, 'errors.generic'));

// POST /api/assistant/messages  { text, files, locale, context }  -> text/event-stream
async function message(req, res, next) {
  const user = req.user;
  const role = user.role;
  let stream = null;
  let locked = false;
  try {
    const settings = config.settings();
    const locale = guard.readLocale(req.body?.locale);
    const fileIds = guard.readFileIds(req.body?.files, settings.maxFilesPerMessage);
    const text = guard.readText(req.body?.text, settings.maxTextLength, { optional: fileIds.length > 0 });
    const context = guard.readContext(req.body?.context);
    if (fileIds.length && !config.fileKinds().length) throw httpError(403, 'Photos and voice notes are not available right now.', 'ASSISTANT_FILES_OFF');
    await guard.rateLimit(user._id, settings);
    const attachments = await files.forMessage(user._id, fileIds);
    const userAttachments = files.attachmentsOf(attachments);
    const storedUserMessage = files.userMessage(text, attachments, { withData: false });

    const saved = await store.acquire(user, role);
    if (!saved) throw httpError(409, t(locale, 'errors.busy'), 'ASSISTANT_BUSY');
    locked = true;

    // The widget's Stop button (or a closed tab) ends the request: stop the model too
    const controller = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) controller.abort();
    });

    stream = openStream(res);
    stream.send('meta', { conversationId: String(saved._id) });
    const history = saved.modelMessages || [];

    if (text && guard.isEmergency(text)) {
      const reply = t(locale, 'emergency.text');
      const card = { type: 'emergency', title: t(locale, 'emergency.title'), tel: '123', label: t(locale, 'emergency.call') };
      stream.send('card', { card });
      stream.send('delta', { text: reply });
      const messageId = await store.saveTurn(user._id, {
        userText: text,
        userAttachments,
        assistantText: reply,
        cards: [card],
        status: 'complete',
        modelMessages: [...history, storedUserMessage, { role: 'assistant', content: reply }],
      });
      locked = false;
      stream.send('done', { messageId, status: 'complete' });
      return stream.end();
    }

    const { runTurn, trimHistory } = require('./ai/run');
    try {
      const outcome = await runTurn({ user, role, locale, text, attachments, context, history, conversationId: saved._id, stream, signal: controller.signal });
      const messageId = await store.saveTurn(user._id, {
        userText: text,
        userAttachments,
        assistantText: outcome.text,
        cards: outcome.cards,
        status: outcome.status,
        modelMessages: outcome.modelMessages,
      });
      locked = false;
      stream.send('done', { messageId, status: outcome.status });
    } catch (error) {
      const partial = error?.partial || { text: '', cards: [] };
      const kept = trimHistory(history, settings.historyTurns, settings.historyBytes);
      const messageId = await store.saveTurn(user._id, {
        userText: text,
        userAttachments,
        assistantText: partial.text,
        cards: partial.cards,
        status: 'error',
        modelMessages: [...kept, storedUserMessage, ...(partial.text ? [{ role: 'assistant', content: partial.text }] : [])],
      });
      locked = false;
      stream.send('error', { code: 'ASSISTANT_FAILED', message: failureText(error, locale), messageId });
    }
    return stream.end();
  } catch (error) {
    if (!stream) return next(error);
    if (!(error?.statusCode < 500)) console.error('Assistant message failed:', error?.code || error?.name || 'Error');
    stream.send('error', { code: error?.code || 'ASSISTANT_FAILED', message: error?.statusCode < 500 ? error.message : t(req.body?.locale, 'errors.generic') });
    return stream.end();
  } finally {
    if (locked) await store.release(user._id).catch(() => {});
  }
}

// POST /api/assistant/actions/:id/confirm  { locale }
const confirmAction = handle(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const data = await actions.confirm(req.user, req.params.id, guard.readLocale(req.body?.locale));
  res.json({ success: true, data });
});

// POST /api/assistant/actions/:id/cancel
const cancelAction = handle(async (req, res) => {
  res.json({ success: true, data: await actions.cancel(req.user, req.params.id) });
});

module.exports = { status, requireEnabled, requireFiles, uploadFile, getFile, conversation, resetConversation, message, confirmAction, cancelAction };
