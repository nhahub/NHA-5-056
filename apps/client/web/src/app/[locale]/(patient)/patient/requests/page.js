import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PatientRequestsView } from '@/features/service-requests/components/PatientRequestsView';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.requests' });
  return {
    title: t('title'),
  };
}

export default async function PatientRequestsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PatientRequestsView />;
}
