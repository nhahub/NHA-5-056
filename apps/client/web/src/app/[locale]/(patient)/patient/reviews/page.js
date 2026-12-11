/**
 * My reviews
 * URL: /[locale]/patient/reviews
 * The reviews this patient wrote after completed visits
 */

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MyReviewsView } from '@/features/patient/components/reviews/MyReviewsView';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.meta' });
  return { title: t('reviews') };
}

export default async function Page({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <MyReviewsView />;
}
