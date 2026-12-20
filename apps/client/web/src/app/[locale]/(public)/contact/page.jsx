import '@/features/landing/styles/landing.css';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ContactPage } from '@/features/landing/components/MarketingPages';
import { enabled as communityEnabled } from '@/features/community/server';
import { SITE_URL } from '@/lib/site';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

function localizedAlternates(href) {
  const languages = Object.fromEntries(routing.locales.map((locale) => [
    locale,
    new URL(getPathname({ href, locale }), SITE_URL).href,
  ]));
  return {
    canonical: languages[routing.defaultLocale],
    languages: { ...languages, 'x-default': languages[routing.defaultLocale] },
  };
}

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'public' });
  const meta = t.raw('marketing.contact.meta');
  const alternates = localizedAlternates('/contact');
  const canonical = new URL(getPathname({ href: '/contact', locale }), SITE_URL).href;

  return {
    title: meta.title,
    description: meta.description,
    alternates: { ...alternates, canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: canonical,
      title: meta.title,
      description: meta.description,
      locale: locale === 'ar' ? 'ar_EG' : 'en_US',
      images: [{ url: '/api/og/providers/default', alt: 'Tabibi Go' }],
    },
    twitter: { card: 'summary_large_image', title: meta.title, description: meta.description, images: ['/api/og/providers/default'] },
  };
}

export default async function Page({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ContactPage locale={locale} communityEnabled={communityEnabled} />;
}
