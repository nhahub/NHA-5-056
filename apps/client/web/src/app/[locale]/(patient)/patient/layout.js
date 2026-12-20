import { SessionQueryBoundary } from '@/lib/query/SessionQueryBoundary';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { pickMessages } from '@/i18n/pick-messages';
import { routing } from '@/i18n/routing';
import { AUTH_ROUTES, HOME_ROUTES, ROLES } from '@/features/auth/constants';
import { getServerSession } from '@/features/auth/services/auth-server';
import { SessionUnavailable } from '@/features/patient/components/shell/SessionUnavailable';
import { PatientShell } from '@/features/patient/components/shell/PatientShell';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { AssistantLauncher } from '@/features/assistant/components/AssistantLauncher';
import { redirect } from '@/i18n/navigation';
// Private workspace: never indexed.
export const metadata = {
  robots: { index: false, follow: false },
};

/**
 * Guard + shell for /patient/*. The session is checked against the Client API (the API still authorizes
 * every call): no session goes to sign-in, a provider goes to the provider home, no role yet goes to the role step.
 *
 * PatientLocaleProvider is NOT rendered here. It lives inside PatientShell (a Client Component) so
 * that LocaleSwitchContext is available to both the shell's own children and to page content passed
 * via {children}. See PatientShell for the full explanation.
 */
export default async function PatientLayout({ children, params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { state, user } = await getServerSession();
  // The API could not be reached (timeout, 429, 5xx): the session may be fine, so show a retry screen, not sign-in.
  if (state === 'unavailable') return <SessionUnavailable locale={locale} />;
  if (!user) {
    redirect({ href: { pathname: AUTH_ROUTES.login, query: { returnTo: PATIENT_ROUTES.dashboard, ...(state === "expired" ? { session: "expired" } : {}) } }, locale });
  }
  if (user.role !== ROLES.PATIENT) {
    redirect({ href: user.role ? HOME_ROUTES.providerDashboard : AUTH_ROUTES.role, locale });
  }

  // Load both workspace bundles through the same next-intl request configuration as all other routes.
  const bundles = Object.fromEntries(await Promise.all(routing.locales.map(async (language) => [
    language,
    pickMessages(await getMessages({ locale: language }), ['common', 'patient', 'assistant']),
  ])));

  return (
    <SessionQueryBoundary key={user.id} scope={`patient:${user.id}`}>
      <PatientShell
        user={{ id: user.id, fullName: user.fullName, email: user.email }}
        initialLocale={locale}
        bundles={bundles}
      >
        {children}
        <AssistantLauncher role="patient" firstName={user.fullName?.trim().split(/\s+/)[0]} />
      </PatientShell>
    </SessionQueryBoundary>
  );
}
