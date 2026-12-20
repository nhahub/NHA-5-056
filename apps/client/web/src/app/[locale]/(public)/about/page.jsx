import '@/features/landing/styles/landing.css';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AboutPage } from '@/features/landing/components/MarketingPages';
import { ApiError } from '@/lib/api/client';
import { serverApiRequest } from '@/lib/api/server';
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
  const meta = t.raw('marketing.about.meta');
  const alternates = localizedAlternates('/about');
  const canonical = new URL(getPathname({ href: '/about', locale }), SITE_URL).href;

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

async function getPublishedCategories() {
  try {
    const response = await serverApiRequest('/catalog/categories', { next: { revalidate: 3600 } });
    if (response?.success !== true || !Array.isArray(response.data?.categories)) {
      throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid catalog categories response.' });
    }
    return { categories: response.data.categories, categoriesError: false };
  } catch (error) {
    if (error instanceof ApiError) return { categories: [], categoriesError: true };
    throw error;
  }
}

export default async function Page({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const catalog = await getPublishedCategories();
  return <AboutPage locale={locale} {...catalog} />;
}
