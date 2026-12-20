'use client';

import { useEffect } from 'react';

/**
 * While the page is scrolling, sets data-pt-scrolling on <html> (cleared 180ms after the last scroll event).
 * The hero ECG line uses it to pause: its glow is a filter that is repainted every frame, which made scrolling
 * hang on slower machines. Idle, the line looks and moves exactly as before.
 */
export function usePauseOnScroll() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    function onScroll() {
      if (!root.hasAttribute('data-pt-scrolling')) root.setAttribute('data-pt-scrolling', '');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => root.removeAttribute('data-pt-scrolling'), 180);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
      root.removeAttribute('data-pt-scrolling');
    };
  }, []);
}
