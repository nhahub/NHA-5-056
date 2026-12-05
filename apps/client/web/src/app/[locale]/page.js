import '@/features/site/styles/site.css';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { HOME_ROUTES, ROLES } from '@/features/auth/constants';
import { getServerUser } from '@/features/auth/services/auth-server';
import { LandingView } from '@/features/site/components/LandingView';
import { PatientHome } from '@/features/site/components/PatientHome';
import { SiteFooter } from '@/features/site/components/SiteFooter';
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { redirect } from '@/i18n/navigation';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';

export default async function HomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const user = await getServerUser();
  if (user?.role === ROLES.PROVIDER) {
    redirect({ href: HOME_ROUTES.providerDashboard, locale });
  }

  const messages = await getMessages();
  const isPatient = user?.role === ROLES.PATIENT;

  return (
    <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common', 'public', 'patient'])}>
      <div className={cn(accentArabic.variable, accentLatin.variable, 'flex min-h-dvh flex-col')}>
        <SiteHeader signedIn={isPatient} />
        <div className="flex flex-1 flex-col">
          {isPatient ? <PatientHome user={user} /> : <LandingView locale={locale} />}
        </div>
        <SiteFooter locale={locale} />
      </div>
    </NextIntlClientProvider>
  );
}
