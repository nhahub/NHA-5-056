import '../globals.css';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { tokens } from '@/components/ui/tokens';
import { pickMessages } from '@/i18n/pick-messages';
import { getDirection, routing } from '@/i18n/routing';
import { plexArabic } from '@/lib/fonts';
import { SITE_URL } from '@/lib/site';
import { cn } from '@/lib/utils/cn';
import AppProviders from '@/providers/AppProviders';
import { ThemeBootstrap } from '@/providers/theme/ThemeBootstrap';

export const viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#FBFBFC' }, { media: '(prefers-color-scheme: dark)', color: '#031416' }] };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'common' });
  return {
    metadataBase: new URL(SITE_URL),
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: '16x16 32x32 48x48' },
        ...[16,32,48].map(size => ({ url: `/favicon-${size}x${size}.png`, type: 'image/png', sizes: `${size}x${size}` })),
        { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    },
    title: { template: `%s | ${t('app.name')}`, default: t('app.name') },
    description: t('app.description'),
    openGraph: {
      type: 'website',
      siteName: t('app.name'),
      title: t('app.name'),
      description: t('app.description'),
      locale: locale === 'ar' ? 'ar_EG' : 'en_US',
      images: [{ url: '/api/og/providers/default', width: 1200, height: 630, alt: t('app.name') }],
    },
    twitter: { card: 'summary_large_image', images: ['/api/og/providers/default'] },
  };
}

export default async function LocaleLayout({ children, params }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const dir = getDirection(locale);
  const messages = await getMessages();

  return (
    <html lang={locale} dir={dir} className={plexArabic.variable} suppressHydrationWarning>
      <body className={cn(plexArabic.className, tokens.page, tokens.text, 'antialiased')}>
        <ThemeBootstrap />
        <NextIntlClientProvider locale={locale} messages={pickMessages(messages, ['common'])}>
          <AppProviders dir={dir}>{children}</AppProviders>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
