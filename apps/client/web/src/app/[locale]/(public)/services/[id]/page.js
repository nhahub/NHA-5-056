import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ServiceProvidersView } from '@/features/service-catalog/components/ServiceProvidersView';
import { SiteFooter } from '@/features/site/components/SiteFooter';
import { serverApiRequest } from '@/lib/api/server';
import { SITE_URL } from '@/lib/site';
import { getPathname } from '@/i18n/navigation';

export async function generateMetadata({ params }) {
  const { locale, id } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.serviceDetail' });

  // Fetch real service data for metadata
  let title = t('providersHeading');
  let description = t('providersSubtitle');
  let image = null;
  let url = `${SITE_URL}${getPathname({ href: `/services/${id}`, locale })}`;

  try {
    const res = await serverApiRequest(`/catalog/services/${encodeURIComponent(id)}`, { next: { revalidate: 60 } });
    const service = res?.data?.service;
    if (service) {
      const name = locale === 'ar' ? service.nameAr : service.nameEn;
      const shortDesc = locale === 'ar' ? service.shortDescriptionAr : service.shortDescriptionEn;
      title = name ? `${name} - Approved Providers | Tabibi Go` : title;
      description = shortDesc ? shortDesc : description;
      image = service.imageUrl;
    }
  } catch (err) {
    // Fallback to defaults if API fails
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      url,
      ...(image && { images: [{ url: image, width: 1200, height: 630 }] }),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(image && { image }),
    },
  };
}

export default async function PublicServiceDetailPage({ params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  return (
    <>
      <ServiceProvidersView serviceId={id} />
      <SiteFooter locale={locale} />
    </>
  );
}
