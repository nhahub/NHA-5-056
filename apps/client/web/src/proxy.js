import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse } from 'next/server';
import { sessionCookieName } from './lib/api/config.mjs';
import { routing } from './i18n/routing';

const handleI18n = createIntlMiddleware(routing);

// Name of the session cookie set by the Client API.
const SESSION_COOKIE = sessionCookieName(process.env);
const PROTECTED_PATH = /^\/(provider|patient)(\/|$)/;
const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`);

// UX guard only: real authorization always happens in the API.
export default function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const match = pathname.match(LOCALE_PREFIX);
  const locale = match ? match[1] : null;
  const path = locale ? pathname.slice(locale.length + 1) || '/' : pathname;

  if (PROTECTED_PATH.test(path) && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = locale && locale !== routing.defaultLocale ? `/${locale}/auth/login` : '/auth/login';
    url.search = `?returnTo=${encodeURIComponent(path + search)}`;
    return NextResponse.redirect(url);
  }

  return handleI18n(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
