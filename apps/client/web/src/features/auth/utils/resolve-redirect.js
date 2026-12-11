import { AUTH_ROUTES, HOME_ROUTES, INTENT_PROVIDER, ROLES } from '../constants';
import { safeReturnTo } from './safe-return-to';

/** Returned when the user has no role yet and came with intent=provider: set the role first, then resolve again. */
export const NEEDS_PROVIDER_ROLE = 'NEEDS_PROVIDER_ROLE';

const PROVIDER_AREA = /^\/provider(\/|\?|$)/;

/** Pure: no browser APIs, safe on the server and the client. */
export function resolveRedirect(user, { intent, returnTo } = {}) {
  if (!user) return AUTH_ROUTES.entry;
  if (!user.role) return intent === INTENT_PROVIDER ? NEEDS_PROVIDER_ROLE : AUTH_ROUTES.role;
  if (user.role === ROLES.PROVIDER) {
    if (!user.providerOnboardingComplete) return HOME_ROUTES.providerOnboarding;
    const back = safeReturnTo(returnTo);
    return back && PROVIDER_AREA.test(back) ? back : HOME_ROUTES.providerDashboard;
  }
  const back = safeReturnTo(returnTo);
  return back && !PROVIDER_AREA.test(back) ? back : HOME_ROUTES.patient;
}
