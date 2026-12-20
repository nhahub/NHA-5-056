import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['ar', 'en'],
  defaultLocale: 'ar',
  localePrefix: 'as-needed',
  // Arabic at "/" for everyone; English only when chosen ("/en"). No redirect based on the browser language.
  localeDetection: false,
});

const RTL_LOCALES = ['ar'];

export function getDirection(locale) {
  return RTL_LOCALES.includes(locale) ? 'rtl' : 'ltr';
}
