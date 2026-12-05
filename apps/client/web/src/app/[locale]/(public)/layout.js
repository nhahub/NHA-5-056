import '@/features/provider/styles/provider.css';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { pickMessages } from '@/i18n/pick-messages';
import { accentArabic, accentLatin } from '@/lib/fonts';
import { cn } from '@/lib/utils/cn';

/** Public pages (indexed). Static and cached: no cookies or session reads in this segment. */
export default async function PublicLayout({ children, params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common', 'public', 'patient', 'provider'])}>
      <div className={cn(accentArabic.variable, accentLatin.variable, 'flex min-h-dvh flex-col')}>{children}</div>
    </NextIntlClientProvider>
  );
}
