import { SessionQueryBoundary } from '@/lib/query/SessionQueryBoundary';
import '@/features/provider/styles/provider.css';
import { cookies } from 'next/headers';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { AUTH_ROUTES, HOME_ROUTES, INTENT_PROVIDER, ROLES } from '@/features/auth/constants';
import { getServerSession } from '@/features/auth/services/auth-server';
import { SessionUnavailable } from '@/features/patient/components/shell/SessionUnavailable';
import { ProviderShell } from '@/features/provider/components/shell/ProviderShell';
import { AssistantLauncher } from '@/features/assistant/components/AssistantLauncher';
import { PROVIDER_ROUTES, SIDEBAR_COOKIE } from '@/features/provider/constants/routes';
import { redirect } from '@/i18n/navigation';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';

// Private workspace: never indexed.
export const metadata = {
  robots: { index: false, follow: false },
};

/**
 * Guard + shell for /provider/*. The proxy already sends visitors without a session cookie to /auth;
 * here the session is checked against the Client API (the API still authorizes every call).
 */
export default async function ProviderLayout({ children, params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { state, user } = await getServerSession();
  if (state === 'unavailable') return <SessionUnavailable locale={locale} />;
  if (!user) {
    redirect({ href: { pathname: AUTH_ROUTES.login, query: { returnTo: PROVIDER_ROUTES.home, ...(state === "expired" ? { session: "expired" } : {}), intent: INTENT_PROVIDER } }, locale });
  }
  if (user.role !== ROLES.PROVIDER) {
    redirect({
      href: user.role ? HOME_ROUTES.patient : { pathname: AUTH_ROUTES.role, query: { intent: INTENT_PROVIDER } },
      locale,
    });
  }

  const sidebarCollapsed = (await cookies()).get(SIDEBAR_COOKIE)?.value === '1';
  const messages = await getMessages();

  return (
    // The accent fonts are loaded for the provider pages only (as in the auth layout).
    <div className={cn(accentArabic.variable, accentLatin.variable)}>
      <NextIntlClientProvider messages={pickMessages(messages, ['common', 'provider', 'assistant'])}>
        <SessionQueryBoundary key={user.id} scope={`provider:${user.id}`}>
          <ProviderShell
            user={{ id: user.id, fullName: user.fullName, email: user.email }}
            initialCollapsed={sidebarCollapsed}
          >
            {children}
            <AssistantLauncher role="provider" firstName={user.fullName?.trim().split(/\s+/)[0]} />
          </ProviderShell>
        </SessionQueryBoundary>
      </NextIntlClientProvider>
    </div>
  );
}
