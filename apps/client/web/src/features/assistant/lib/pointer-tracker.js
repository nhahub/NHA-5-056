/**
 * Tracks the cursor with one passive window listener and exposes it through a plain mutable object, so the mascot's
 * animation loop can read it every frame with no React re-render and no allocation.
 * gaze(out) writes the cursor direction relative to the mascot (each axis in [-1, 1]) and returns false without a cursor.
 */
export function createPointerTracker(range = 320) {
  const state = { clientX: 0, clientY: 0, active: false, lastMove: typeof performance !== 'undefined' ? performance.now() : 0 };
  let rect = null;
  let anchor = null;
  let measuredAt = 0;

  const measure = () => {
    rect = anchor ? anchor.getBoundingClientRect() : null;
    measuredAt = performance.now();
  };

  return {
    state,
    gaze(out) {
      if (!state.active || !anchor) return false;
      if (!rect || performance.now() - measuredAt > 500) measure();
      if (!rect) return false;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.38;
      out.x = Math.tanh((state.clientX - cx) / range);
      out.y = Math.tanh((state.clientY - cy) / range);
      return true;
    },
    attach(el) {
      anchor = el;
      measure();
      const onMove = (e) => {
        state.clientX = e.clientX;
        state.clientY = e.clientY;
        state.active = true;
        state.lastMove = performance.now();
      };
      const onRelease = (e) => {
        if (e.pointerType !== 'mouse') state.active = false; // touch has no resting cursor
      };
      const onLeave = () => {
        state.active = false;
      };
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerup', onRelease, { passive: true });
      window.addEventListener('pointercancel', onRelease, { passive: true });
      window.addEventListener('resize', measure, { passive: true });
      window.addEventListener('blur', onLeave);
      document.documentElement.addEventListener('mouseleave', onLeave);
      return () => {
        ro.disconnect();
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onRelease);
        window.removeEventListener('pointercancel', onRelease);
        window.removeEventListener('resize', measure);
        window.removeEventListener('blur', onLeave);
        document.documentElement.removeEventListener('mouseleave', onLeave);
        anchor = null;
        rect = null;
      };
    },
  };
}
