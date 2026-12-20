'use client';

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useBrowser';

const ANCHOR_GAP = 12;

/**
 * Keeps the message list pinned to the newest content while the user is at the bottom, and leaves them alone as soon
 * as they scroll up to read. `trigger` changes with the content; `forceKey` re-pins (the user just sent a message).
 *
 * While an answer is being written (`followUntil` set to the user's question), the list follows it only until that
 * question reaches the top: a long answer (text + cards) then reads from its start, the rest waits below the fold
 * behind the "latest" button, instead of the view jumping to the last card.
 */
export function useStickToBottom(trigger, forceKey, followUntil = null) {
  const ref = useRef(null);
  const stick = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const reduced = useReducedMotion();

  const onScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    stick.current = near;
    setAtBottom((prev) => (prev === near ? prev : near));
  }, []);

  useLayoutEffect(() => {
    stick.current = true;
  }, [forceKey]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !stick.current) return;
    let target = el.scrollHeight - el.clientHeight;
    const anchor = followUntil ? el.querySelector(`[data-mid="${CSS.escape(String(followUntil))}"]`) : null;
    if (anchor) {
      const top = anchor.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - ANCHOR_GAP;
      target = Math.min(target, Math.max(top, el.scrollTop));
    }
    el.scrollTop = target;
  }, [trigger, forceKey, followUntil]);

  const scrollToBottom = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    stick.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  }, [reduced]);

  return { ref, onScroll, atBottom, scrollToBottom };
}
