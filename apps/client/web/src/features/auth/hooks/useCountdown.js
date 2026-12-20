'use client';

import { useSyncExternalStore } from 'react';

const clock = {
  subscribe(callback) {
    const id = window.setInterval(callback, 500);
    return () => window.clearInterval(id);
  },
  // Rounded to the second so consecutive reads return the same value.
  getSnapshot: () => Math.floor(Date.now() / 1000) * 1000,
  getServerSnapshot: () => 0,
};

/** Seconds left until `timestamp` (ms). null before hydration. */
export function useCountdownTo(timestamp) {
  const now = useSyncExternalStore(clock.subscribe, clock.getSnapshot, clock.getServerSnapshot);
  if (now === 0) return null;
  if (!timestamp) return 0;
  // Both values in whole seconds, so a 60s wait reads 1:00 → 0:01, never 1:01.
  const target = Math.floor(timestamp / 1000) * 1000;
  return Math.max(0, (target - now) / 1000);
}
