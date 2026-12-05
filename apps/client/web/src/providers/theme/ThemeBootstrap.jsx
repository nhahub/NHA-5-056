'use client';

import { useRef } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { themeBootstrap } from './theme-runtime.mjs';

// Next's server insertion API flushes this blocking bootstrap with the initial HTML.
// It is never returned by a client render (including locale/layout remounts).
export function ThemeBootstrap() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script id="tabibi-theme-bootstrap" dangerouslySetInnerHTML={{ __html: themeBootstrap }} />;
  });
  return null;
}
