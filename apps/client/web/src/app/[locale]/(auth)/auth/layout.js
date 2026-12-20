import '@/features/auth/styles/auth.css';
import { Suspense } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { ArchLoader } from '@/features/auth/components/ArchLoader';
import { AuthShell } from '@/features/auth/components/AuthShell';
import { AuthFlowProvider } from '@/features/auth/hooks/useAuthFlow';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';

export const metadata = {
  robots: { index: false, follow: false },
};

export default async function AuthLayout({ children, params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'common' });
  const messages = await getMessages();

  return (
    // The accent fonts are loaded for the auth pages only.
    <div className={cn(accentArabic.variable, accentLatin.variable)}>
      <NextIntlClientProvider messages={pickMessages(messages, ['common', 'auth'])}>
        <Suspense fallback={<ArchLoader label={t('loading')} />}>
          <AuthFlowProvider>
            <AuthShell>{children}</AuthShell>
          </AuthFlowProvider>
        </Suspense>
      </NextIntlClientProvider>
    </div>
  );
}
