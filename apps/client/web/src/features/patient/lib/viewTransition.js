import { flushSync } from 'react-dom';

/**
 * Runs a screen change inside the browser View Transitions API (the same soft cross-fade as the admin):
 * the old picture stays on screen, the new one is prepared behind it, and they fade into each other.
 * There is never a black frame in between. Without the API, or with "reduce motion", the change is instant.
 * `update` may return a promise (the new screen is not ready until it settles). `kind` ('theme' or 'lang') is put on <html> as data-pt-vt while it runs (the CSS sets the fade length for it).
 */
export function withViewTransition(update, kind) {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (typeof document.startViewTransition !== 'function' || reduce) {
    update();
    return;
  }

  // After the first switch the page's own rise-in animation stays off, so it never plays on top of the fade.
  // Data attributes, not classes: React owns the <html> class and would wipe a class when the language changes.
  root.setAttribute('data-pt-calm', '');
  root.setAttribute('data-pt-vt', kind);
  const transition = document.startViewTransition(() => {
    let result;
    flushSync(() => {
      result = update();
    });
    return result && typeof result.then === 'function' ? result : undefined;
  });
  const cleanup = () => root.removeAttribute('data-pt-vt');
  transition.finished.then(cleanup, cleanup);
}
