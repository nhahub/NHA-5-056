'use client';

import { useEffect, useState } from 'react';

/** The current time in ms, refreshed every minute, so "5m ago" and "next visit" stay right without a reload. */
export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
