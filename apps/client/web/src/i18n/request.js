import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing';

// One JSON file per namespace and locale: src/messages/<locale>/<namespace>.json
const NAMESPACES = ['common', 'auth', 'provider', 'patient', 'public', 'landing', 'assistant'];

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  const entries = await Promise.all(
    NAMESPACES.map(async (namespace) => [
      namespace,
      (await import(`../messages/${locale}/${namespace}.json`)).default,
    ]),
  );

  return { locale, messages: Object.fromEntries(entries), timeZone: 'Africa/Cairo' };
});
