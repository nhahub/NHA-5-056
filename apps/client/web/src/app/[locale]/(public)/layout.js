import '@/features/provider/styles/provider.css';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';
import { SiteHeader } from '@/features/site/components/SiteHeader';

/** Public pages (indexed). Static and cached: no cookies or session reads in this segment. */
export default async function PublicLayout({ children, params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();
  const t = await getTranslations({ locale, namespace: 'landing' });

  return (
    <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common', 'public', 'patient', 'provider', 'landing'])}>
      <div className={cn(accentArabic.variable, accentLatin.variable, 'flex min-h-dvh flex-col')}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:px-5 focus:py-3 focus:text-content">{t('nav.skipToContent')}</a>
        <SiteHeader />
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
