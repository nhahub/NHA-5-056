import { setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/navigation';
import { AUTH_ROUTES, INTENT_PROVIDER } from '@/features/auth/constants';
import { safeReturnTo } from '@/features/auth/utils/safe-return-to';

export default async function AuthIndexPage({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const queryParams = await searchParams;
  const intent = queryParams?.intent === INTENT_PROVIDER ? INTENT_PROVIDER : undefined;
  const returnTo = safeReturnTo(typeof queryParams?.returnTo === 'string' ? queryParams.returnTo : null) ?? undefined;

  const query = {
    ...(intent ? { intent } : {}),
    ...(returnTo ? { returnTo } : {}),
  };

  redirect({ href: { pathname: AUTH_ROUTES.login, query }, locale });
}
