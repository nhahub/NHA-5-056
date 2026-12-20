import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getPublicProvider } from '@/features/provider/api/provider-server';
import { PublicProfile } from '@/features/provider/components/public/PublicProfile';
import { SiteFooter } from '@/features/site/components/SiteFooter';
import { getPathname } from '@/i18n/navigation';
import { SITE_URL } from '@/lib/site';
import { idFromSlug } from '@/features/provider/lib/slug';

export const revalidate = 300;

export function generateStaticParams() {
  return [];
}

async function loadProvider(slug) {
  const id = idFromSlug(slug);
  return id ? getPublicProvider(id) : null;
}

function truncate(text, max) {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export async function generateMetadata({ params }) {
  const { locale, slug } = await params;
  const data = await loadProvider(slug);

  if (!data) {
    return {
      title: 'Provider not found',
    };
  }

  const provider = data.provider;
  const title = `${provider.fullName} - Healthcare Provider | Tabibi Go`;
  const description = truncate(provider.bio || 'Verified healthcare professional', 160);
  const url = `${SITE_URL}${getPathname({ href: `/providers/${slug}`, locale })}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      url,
      ...(provider.photoUrl && { images: [{ url: provider.photoUrl, width: 400, height: 400, alt: provider.fullName }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(provider.photoUrl && { image: provider.photoUrl }),
    },
  };
}

export default async function ProviderProfilePage({ params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const data = await loadProvider(slug);
  if (!data) {
    notFound();
  }

  return (
    <>
      <PublicProfile provider={data.provider} services={data.services} locale={locale} />
      <SiteFooter locale={locale} />
    </>
  );
}
