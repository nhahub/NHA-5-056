import 'server-only';
import { getSessionCookieHeader, serverApiRequest } from '@/lib/api/server';
import { checkSession } from '@/lib/api/session.mjs';
import { redirect } from '@/i18n/navigation';
import { AUTH_ROUTES } from '../constants';
import { NEEDS_PROVIDER_ROLE, resolveRedirect } from '../utils/resolve-redirect';
import { AUTH_ENDPOINTS, adaptUser } from './auth-endpoints';

/** Read the cookie-backed session. Network/contract failures are not a guest session. */
export async function getServerSession() {
  return checkSession({
    cookieHeader: await getSessionCookieHeader(),
    readUser: async options => adaptUser(await serverApiRequest(AUTH_ENDPOINTS.getMe.path, options)),
  });
}

/** Existing optional-user callers retain their user/null interface. */
export async function getServerUser() {
  return (await getServerSession()).user;
}

/** Signed-in users never see the auth forms: send them where they belong (no flash of the form). */
export async function redirectSignedInUser({ locale, searchParams = {}, roleStep = false }) {
  const user = await getServerUser();
  if (!user) return;

  const intent = typeof searchParams.intent === 'string' ? searchParams.intent : undefined;
  const returnTo = typeof searchParams.returnTo === 'string' ? searchParams.returnTo : undefined;
  const target = resolveRedirect(user, { intent, returnTo });

  if (target === NEEDS_PROVIDER_ROLE || target === AUTH_ROUTES.role) {
    if (roleStep) return;
    redirect({ href: { pathname: AUTH_ROUTES.role, query: intent ? { intent } : {} }, locale });
  }
  redirect({ href: target, locale });
}
