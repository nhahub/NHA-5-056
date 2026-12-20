'use client';

import { useCallback, useEffect, useState } from 'react';
import { hintFor } from '../lib/proactive';

// Session memory: the greeting shows once, each page's offer once, and "dismiss" stops them all for the session
const OFF_KEY = 'tabibi-assistant:offers-off';
const SEEN_KEY = 'tabibi-assistant:offers-seen';
const GREETED_KEY = 'tabibi-assistant:greeted';
const GREETING_DELAY_MS = 6000;
const VISIBLE_MS = 12000;
// Signs of progress on the page. Moving the mouse around is not progress (that is often what being stuck looks like).
const PROGRESS_EVENTS = ['keydown', 'pointerdown', 'wheel', 'touchstart'];

const session = {
  get(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      /* storage blocked: offers may repeat, nothing breaks */
    }
  },
};
const seenKeys = () => new Set((session.get(SEEN_KEY) || '').split(',').filter(Boolean));

/**
 * The assistant's own offers of help: one greeting per session, then an offer on pages listed in lib/proactive.js
 * when the user stays still there for a while. Never while the chat is open or the tab is hidden.
 * @returns {{ offer: null | { key, kind: 'greeting'|'page', n, path, idleSeconds? }, dismiss: () => void, clear: () => void }}
 */
export function useHelpOffers({ role, path, enabled, paused }) {
  const [offer, setOffer] = useState(null);
  const [off, setOff] = useState(() => session.get(OFF_KEY) === '1');

  useEffect(() => {
    if (!enabled || off || session.get(GREETED_KEY)) return undefined;
    const id = setTimeout(() => {
      session.set(GREETED_KEY, '1');
      setOffer((current) => current ?? { key: 'greeting', kind: 'greeting', n: Date.now(), path });
    }, GREETING_DELAY_MS);
    return () => clearTimeout(id);
  }, [enabled, off, path]);

  useEffect(() => {
    const hint = hintFor(role, path);
    if (!enabled || off || !hint || seenKeys().has(hint.key)) return undefined;
    let timer;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const seen = seenKeys();
        seen.add(hint.key);
        session.set(SEEN_KEY, [...seen].join(','));
        setOffer({ key: hint.key, kind: 'page', n: Date.now(), path, idleSeconds: Math.round(hint.idleMs / 1000) });
      }, hint.idleMs);
    };
    PROGRESS_EVENTS.forEach((name) => window.addEventListener(name, arm, { passive: true, capture: true }));
    arm();
    return () => {
      clearTimeout(timer);
      PROGRESS_EVENTS.forEach((name) => window.removeEventListener(name, arm, { capture: true }));
    };
  }, [role, path, enabled, off]);

  // Shown for a while, longer while the pointer is on it
  useEffect(() => {
    if (!offer || paused) return undefined;
    const id = setTimeout(() => setOffer(null), VISIBLE_MS);
    return () => clearTimeout(id);
  }, [offer, paused]);

  const dismiss = useCallback(() => {
    session.set(OFF_KEY, '1');
    setOff(true);
    setOffer(null);
  }, []);
  const clear = useCallback(() => setOffer(null), []);

  const visible = enabled && !off && offer && (offer.kind === 'greeting' || offer.path === path) ? offer : null;
  return { offer: visible, dismiss, clear };
}
