'use client';

import { useTheme } from '@/providers/theme/ThemeProvider';
import { useCallback } from 'react';
import { useLocaleSwitch } from '../components/shell/PatientLocaleProvider';
import { withViewTransition } from '../lib/viewTransition';

/** Dark/light switch: the whole screen cross-fades softly (the admin's View Transition, 550ms). */
export function useSmoothTheme() {
  const { resolvedTheme, setTheme } = useTheme();
  const toggle = useCallback(() => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    withViewTransition(() => {
      // Set the attribute right away so the new picture is already in the new colors.
      document.documentElement.setAttribute('data-theme', next);
      setTheme(next);
    }, 'theme');
  }, [resolvedTheme, setTheme]);
  const useSystem = useCallback(() => withViewTransition(() => setTheme('system'), 'theme'), [setTheme]);
  return { resolvedTheme, toggle, useSystem };
}

/**
 * Arabic/English switch: in place, like the admin. The page is already in both languages, so one React update
 * inside the View Transition swaps text and direction, and the old and new pictures cross-fade (480ms).
 */
export function useSmoothLocale() {
  const { locale, switchLocale } = useLocaleSwitch();
  const next = locale === 'ar' ? 'en' : 'ar';
  return { locale, next, switchLocale };
}
