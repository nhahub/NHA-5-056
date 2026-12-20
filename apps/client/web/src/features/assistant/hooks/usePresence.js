'use client';

import { useEffect, useState } from 'react';

/** Keeps `value` mounted for `exitMs` after it becomes null, so an exit animation can play. */
export function usePresence(value, exitMs = 200) {
  const [rendered, setRendered] = useState(value);
  const [phase, setPhase] = useState('in');
  const [previous, setPrevious] = useState(value);

  // A new value shows at once (adjusting state while rendering, the React way, instead of in an effect)
  if (value !== previous) {
    setPrevious(value);
    if (value !== null) {
      setRendered(value);
      setPhase('in');
    } else if (rendered !== null) {
      setPhase('out');
    }
  }

  useEffect(() => {
    if (phase !== 'out') return undefined;
    const id = setTimeout(() => setRendered(null), exitMs);
    return () => clearTimeout(id);
  }, [phase, exitMs]);

  return { rendered, phase };
}
