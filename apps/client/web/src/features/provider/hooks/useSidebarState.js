'use client';

import { useCallback, useState } from 'react';
import { SIDEBAR_COOKIE } from '../constants/routes';

/** Collapsed / expanded sidebar, remembered in a cookie (read by the server layout: no layout jump). */
export function useSidebarState(initialCollapsed = false) {
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  const toggle = useCallback(() => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? 1 : 0}; path=/; max-age=31536000; samesite=lax`;
  }, [collapsed]);

  return { collapsed, toggle };
}
