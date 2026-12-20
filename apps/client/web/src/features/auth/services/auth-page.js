import 'server-only';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirectSignedInUser } from './auth-server';

export function authMetadata(key) {
  return async function generateMetadata({ params }) {
    const { locale } = await params;
    const t = await getTranslations({ locale, namespace: 'auth.meta' });
    return { title: t(key) };
  };
}

/** Thin server page: redirect signed-in users, then render the client screen. */
export function authPage(Screen, { roleStep = false } = {}) {
  return async function AuthPage({ params, searchParams }) {
    const { locale } = await params;
    setRequestLocale(locale);
    await redirectSignedInUser({ locale, searchParams: await searchParams, roleStep });
    return <Screen />;
  };
}
