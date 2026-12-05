import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProvidersSearchView } from '@/features/providers/components/ProvidersSearchView';
import { SiteFooter } from '@/features/site/components/SiteFooter';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({locale,namespace:'patient.discovery'});
  return {
    title: `${t('directoryTitle')} | Tabibi Go`,
    description: t('directoryDescription'),
    openGraph: {
      title: t('directoryTitle'),
      description: t('directoryDescription'),
      type: 'website',
    },
  };
}

export default async function ProvidersPage({ params, searchParams }) {
  const { locale } = (await params) || { locale: 'en' };
  const resolved = await searchParams;
  if (locale) setRequestLocale(locale);

  const initialProps = {
    initialQ: resolved?.q || '',
    initialGovernorate: resolved?.governorate || '',
    initialMinRating: resolved?.minRating || '',
    initialSort: resolved?.sort || 'rating',
  };

  return (
    <>
      <ProvidersSearchView {...initialProps} />
      <SiteFooter locale={locale} />
    </>
  );
}
