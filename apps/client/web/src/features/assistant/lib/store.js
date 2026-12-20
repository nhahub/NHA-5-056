import { assistantApi } from '../api/assistant-api';
import { uid } from './id';
import { mergeMessages, upsertMessage } from './messages';
import { scheduleFrame } from './raf';

/**
 * The widget's state, kept in one small store per mounted widget (read with useSyncExternalStore, no global library).
 *
 * state:
 *   loaded      the saved conversation was fetched (on first open)
 *   status      idle | thinking (sent, nothing back yet) | streaming | error
 *   messages    [{ id, role: 'user'|'assistant', text, cards[], status, activity, chips?, local? }]
 *   actions     { [actionId]: { status, error? } } local confirm/cancel progress, on top of each card's status
 *   error       { kind, message? } for the banner
 *   unread      answers that finished while the panel was closed
 */
export const MAX_MESSAGE_LENGTH = 1000;

const ERROR_KINDS = {
  NETWORK_ERROR: 'network',
  TIMEOUT: 'timeout',
  STREAM_INTERRUPTED: 'network',
  RATE_LIMITED: 'rate_limit',
  ASSISTANT_BUSY: 'busy',
  ASSISTANT_UNAVAILABLE: 'unavailable',
  UNAUTHORIZED: 'session',
  SESSION_EXPIRED: 'session',
  SESSION_ENDED: 'session',
  SESSION_CHANGED: 'session',
  MESSAGE_TOO_LONG: 'tooLong',
  FILE_EXPIRED: 'fileExpired',
  ASSISTANT_FILES_OFF: 'filesOff',
};

export function errorInfo(error) {
  const kind = ERROR_KINDS[error?.code] || (error?.status === 401 ? 'session' : error?.status >= 500 ? 'server' : error?.code === 'ASSISTANT_FAILED' ? 'server' : 'unknown');
  return { kind, message: typeof error?.message === 'string' && error.status && error.status < 500 ? error.message : undefined, retryAfter: error?.retryAfter ?? null };
}

const isAbort = (error) => error?.name === 'AbortError';

const shapeSaved = (m) => ({
  id: m.id,
  role: m.role,
  text: m.text || '',
  attachments: Array.isArray(m.attachments) ? m.attachments : [],
  cards: Array.isArray(m.cards) ? m.cards : [],
  status: m.status === 'error' ? 'error' : 'complete',
  activity: null,
});

/**
 * @param {{ getLocale: () => string, getContext: () => object, onDataChanged?: () => void }} deps
 */
export function createAssistantStore(deps) {
  let state = { loaded: false, loading: false, status: 'idle', messages: [], actions: {}, error: null, unread: 0, viewing: false };
  const listeners = new Set();
  let controller = null;
  let pending = '';
  let cancelFlush = null;
  let loadPromise = null;
  let waitingForHistory = false;

  const getState = () => state;
  const set = (update) => {
    state = { ...state, ...(typeof update === 'function' ? update(state) : update) };
    listeners.forEach((listener) => listener());
  };
  const patchMessage = (id, fn) => set((s) => ({ messages: s.messages.map((m) => (m.id === id ? fn(m) : m)) }));
  const busy = () => state.status === 'thinking' || state.status === 'streaming';

  /** The saved conversation, once. Every caller waits for the same request. */
  function load() {
    if (state.loaded) return Promise.resolve();
    if (loadPromise) return loadPromise;
    set({ loading: true });
    loadPromise = (async () => {
      try {
        const saved = await assistantApi.conversation();
        // Keep what exists only here (a help-offer line), never a second copy of a saved message
        set((s) => ({ loaded: true, loading: false, messages: mergeMessages((saved.messages || []).map(shapeSaved), s.messages) }));
      } catch {
        set({ loaded: true, loading: false });
      } finally {
        loadPromise = null;
      }
    })();
    return loadPromise;
  }

  async function runTurn(text, extraContext, attachments = []) {
    const ctrl = new AbortController();
    controller = ctrl;
    const isCurrent = () => controller === ctrl;
    const assistantId = uid();
    pending = '';
    set((s) => ({
      status: 'thinking',
      error: null,
      messages: [...s.messages, { id: assistantId, role: 'assistant', text: '', cards: [], status: 'streaming', activity: null }],
    }));

    // Words can arrive faster than the screen refreshes: one store update per frame
    const flush = () => {
      cancelFlush?.();
      cancelFlush = null;
      if (!pending || !isCurrent()) return;
      const chunk = pending;
      pending = '';
      set((s) => ({ status: 'streaming', messages: s.messages.map((m) => (m.id === assistantId ? { ...m, text: m.text + chunk, activity: null } : m)) }));
    };

    const settle = (outcome, error = null) => {
      set((s) => {
        const message = s.messages.find((m) => m.id === assistantId);
        const keep = Boolean(message && (message.text.trim() || message.cards.length));
        return {
          messages: keep
            ? s.messages.map((m) => (m.id === assistantId ? { ...m, status: outcome === 'error' ? 'error' : 'complete', activity: null } : m))
            : s.messages.filter((m) => m.id !== assistantId),
          status: outcome === 'error' ? 'error' : 'idle',
          error,
          unread: outcome === 'complete' && keep && !s.viewing ? s.unread + 1 : s.unread,
        };
      });
    };

    try {
      await assistantApi.send(
        {
          text,
          ...(attachments.length ? { files: attachments.map((file) => file.id) } : {}),
          locale: deps.getLocale(),
          context: { ...deps.getContext(), ...extraContext },
        },
        {
          onActivity: (tool) => isCurrent() && patchMessage(assistantId, (m) => ({ ...m, activity: tool })),
          onDelta: (chunk) => {
            if (!isCurrent()) return;
            pending += chunk;
            if (!cancelFlush) {
              cancelFlush = scheduleFrame(() => {
                cancelFlush = null;
                flush();
              });
            }
          },
          onCard: (card) => {
            if (!isCurrent()) return;
            flush();
            set((s) => ({ status: 'streaming', messages: s.messages.map((m) => (m.id === assistantId ? { ...m, cards: [...m.cards, card], activity: null } : m)) }));
          },
        },
        ctrl.signal
      );
      flush();
      if (isCurrent()) settle('complete');
      if (state.messages.some((m) => m.id === assistantId && m.cards.some((c) => c.type === 'result'))) deps.onDataChanged?.();
    } catch (error) {
      flush();
      if (!isCurrent()) return;
      if (isAbort(error) || ctrl.signal.aborted) settle('aborted');
      else settle('error', errorInfo(error));
    } finally {
      if (isCurrent()) controller = null;
    }
  }

  return {
    getState,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    load,

    /** A message: text, and/or photos / a voice note already uploaded ({ id, kind, ... } from assistantApi.upload). */
    async send(raw, extraContext = {}, attachments = []) {
      const text = String(raw || '').trim().slice(0, MAX_MESSAGE_LENGTH);
      const files = Array.isArray(attachments) ? attachments.filter((file) => file?.id) : [];
      if ((!text && !files.length) || busy() || waitingForHistory) return;
      // A message sent before the saved history arrived would be shown twice (here, then again in the history)
      if (!state.loaded) {
        waitingForHistory = true;
        try {
          await load();
        } finally {
          waitingForHistory = false;
        }
        if (busy()) return;
      }
      set((s) => ({ error: null, messages: [...s.messages, { id: uid(), role: 'user', text, attachments: files, cards: [], status: 'complete' }] }));
      await runTurn(text, extraContext, files);
    },

    stop() {
      controller?.abort();
    },

    async retry() {
      if (state.status !== 'error') return;
      const lastUser = state.messages.map((m) => m.role).lastIndexOf('user');
      if (lastUser === -1) return;
      const { text, attachments = [] } = state.messages[lastUser];
      set((s) => ({ messages: s.messages.slice(0, lastUser + 1), error: null, status: 'idle' }));
      await runTurn(text, {}, attachments);
    },

    async reset() {
      if (busy()) controller?.abort();
      controller = null;
      cancelFlush?.();
      cancelFlush = null;
      pending = '';
      set({ messages: [], actions: {}, status: 'idle', error: null, unread: 0 });
      try {
        await assistantApi.reset(deps.getLocale());
      } catch (error) {
        set({ error: errorInfo(error), status: 'error' });
      }
    },

    async confirm(actionId) {
      if (state.actions[actionId]?.status === 'working') return;
      set((s) => ({ actions: { ...s.actions, [actionId]: { status: 'working' } } }));
      try {
        const result = await assistantApi.confirm(actionId, deps.getLocale());
        set((s) => ({
          actions: { ...s.actions, [actionId]: { status: result.action.status } },
          messages: result.message ? upsertMessage(s.messages, { ...shapeSaved(result.message), id: result.message.id || uid() }) : s.messages,
          unread: s.viewing ? s.unread : s.unread + 1,
        }));
        if (result.action.status === 'done') deps.onDataChanged?.();
      } catch (error) {
        const status = error?.code === 'ACTION_EXPIRED' ? 'expired' : error?.code === 'ACTION_HANDLED' ? 'handled' : 'pending';
        set((s) => ({ actions: { ...s.actions, [actionId]: { status, error: status === 'pending' ? errorInfo(error) : null } } }));
      }
    },

    async cancel(actionId) {
      if (state.actions[actionId]?.status === 'working') return;
      set((s) => ({ actions: { ...s.actions, [actionId]: { status: 'working' } } }));
      try {
        await assistantApi.cancel(actionId);
        set((s) => ({ actions: { ...s.actions, [actionId]: { status: 'cancelled' } } }));
      } catch (error) {
        const status = error?.code === 'ACTION_HANDLED' ? 'handled' : 'pending';
        set((s) => ({ actions: { ...s.actions, [actionId]: { status, error: status === 'pending' ? errorInfo(error) : null } } }));
      }
    },

    /** A local opening line (from a help offer), with quick replies. Not saved on the server. */
    seed(text, chips = []) {
      if (busy()) return;
      set((s) => ({ messages: [...s.messages, { id: uid(), role: 'assistant', text, cards: [], status: 'complete', chips, local: true }] }));
    },

    setViewing(viewing) {
      set((s) => ({ viewing, unread: viewing ? 0 : s.unread }));
    },
  };
}
