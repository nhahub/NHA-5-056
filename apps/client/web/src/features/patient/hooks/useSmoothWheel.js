'use client';

import { useEffect } from 'react';

/**
 * Eased mouse-wheel scrolling for the scrolling lists inside the patient area (sidebar, drawer). CSS cannot ease a wheel notch, so this
 * takes over wheel events from a physical mouse wheel only and moves the nearest scrollable element toward a target
 * a little every frame. Touch and trackpads already scroll smoothly and are left alone. Off with "reduce motion".
 */
const STEP = 1; // pixels moved per wheel pixel
const EASE = 0.1; // share of the remaining distance covered per 16ms frame; lower is softer and slower

function scrollerFor(node) {
  for (let el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const style = getComputedStyle(el);
    if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
  }
  return document.scrollingElement || document.documentElement;
}

export function useSmoothWheel() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (window.localStorage.getItem('pt-no-smooth-wheel') === '1') return undefined;
    const states = new WeakMap();

    function limits(el) {
      const root = el === document.scrollingElement;
      return { root, max: el.scrollHeight - (root ? window.innerHeight : el.clientHeight) };
    }

    function frame(el, state, now) {
      const dt = Math.min(48, now - state.last);
      state.last = now;
      const k = 1 - (1 - EASE) ** (dt / 16);
      const diff = state.target - state.pos;
      state.pos = Math.abs(diff) < 0.5 ? state.target : state.pos + diff * k;
      state.set = state.pos;
      el.scrollTo({ top: state.pos, behavior: 'instant' });
      if (state.pos === state.target) {
        state.raf = 0;
      } else {
        state.raf = requestAnimationFrame((t) => frame(el, state, t));
      }
    }

    function onWheel(event) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      // A physical wheel sends big steps (about 100); trackpads send small ones.
      if (event.deltaMode === 0 && Math.abs(event.deltaY) < 50) return;
      if (getComputedStyle(document.body).overflow === 'hidden') return;
      if (event.target.closest?.('input, textarea, select, [data-no-smooth], [role="listbox"], [role="menu"]')) return;
      const el = scrollerFor(event.target);
      // The page itself keeps the browser's own scrolling (it runs off the main thread, so it stays smooth even
      // when the page is busy). Opt in for A/B tests: localStorage.setItem('pt-smooth-page', '1').
      if (el === document.scrollingElement && window.localStorage.getItem('pt-smooth-page') !== '1') return;
      const { max } = limits(el);
      if (max <= 0) return;
      let state = states.get(el);
      if (!state) {
        state = { pos: el.scrollTop, target: el.scrollTop, set: -1, raf: 0, last: 0 };
        states.set(el, state);
      }
      if (!state.raf || Math.abs(el.scrollTop - state.set) > 2) {
        state.pos = el.scrollTop;
        state.target = el.scrollTop;
      }
      const unit = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? window.innerHeight : 1;
      const next = Math.max(0, Math.min(max, state.target + event.deltaY * unit * STEP));
      if (next === state.target && (state.target === 0 || state.target === max)) return; // at the edge: let it chain
      event.preventDefault();
      state.target = next;
      if (!state.raf) {
        state.last = performance.now();
        state.raf = requestAnimationFrame((t) => frame(el, state, t));
      }
    }

    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      };
  }, []);
}
