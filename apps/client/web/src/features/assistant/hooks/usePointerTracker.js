'use client';

import { useEffect, useState } from 'react';
import { createPointerTracker } from '../lib/pointer-tracker';

export function usePointerTracker(anchor) {
  const [tracker] = useState(() => createPointerTracker());
  useEffect(() => {
    const el = anchor.current;
    return el ? tracker.attach(el) : undefined;
  }, [anchor, tracker]);
  return tracker;
}
