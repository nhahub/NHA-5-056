'use client';

import { NextIntlClientProvider } from 'next-intl';
import { Direction } from 'radix-ui';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { withViewTransition } from '../../lib/viewTransition';

const LocaleSwitchContext = createContext(null);

/** Arabic is at "/", English at "/en" (same rule as the router). */
function urlForLocale(locale) {
  const { pathname, search, hash } = window.location;
  const rest = pathname.replace(/^\/(en|ar)(?=\/|$)/, '') || '/';
  const base = locale === 'ar' ? rest : `/en${rest === '/' ? '' : rest}`;
  return `${base}${search}${hash}`;
}

/**
 * The patient area changes language in place, like the admin: both languages are already in the page, so the
 * switch is one instant React update inside a View Transition (soft cross-fade, no reload, no blank frame).
 * The address bar is updated to the other language's URL, so refresh and shared links still work.
 */
export function PatientLocaleProvider({ initialLocale, bundles, children }) {
  const [locale, setLocale] = useState(initialLocale);
  const [seen, setSeen] = useState(initialLocale);
  if (seen !== initialLocale) {
    // The server sent a new language (for example a full page load): follow it.
    setSeen(initialLocale);
    setLocale(initialLocale);
  }

  const switchLocale = useCallback(() => {
    const next = locale === 'ar' ? 'en' : 'ar';
    withViewTransition(() => {
      const root = document.documentElement;
      root.lang = next;
      root.dir = next === 'ar' ? 'rtl' : 'ltr';
      window.history.replaceState(window.history.state, '', urlForLocale(next));
      setLocale(next);
    }, 'lang');
  }, [locale]);

  const value = useMemo(() => ({ locale, switchLocale }), [locale, switchLocale]);

  return (
    <LocaleSwitchContext.Provider value={value}>
      <NextIntlClientProvider locale={locale} messages={bundles[locale]} timeZone="Africa/Cairo">
        <Direction.Provider dir={locale === 'ar' ? 'rtl' : 'ltr'}>{children}</Direction.Provider>
      </NextIntlClientProvider>
    </LocaleSwitchContext.Provider>
  );
}

export function useLocaleSwitch() {
  const value = useContext(LocaleSwitchContext);
  if (!value) throw new Error('useLocaleSwitch must be used inside PatientLocaleProvider');
  return value;
}
