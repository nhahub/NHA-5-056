import { getTranslations, setRequestLocale } from 'next-intl/server';
import { NewPatientRequestView } from '@/features/service-requests/components/NewPatientRequestView';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.newRequest' });
  return { title: t('title'), robots: { index: false, follow: false } };
}

// A static segment is required: otherwise Next routes "new" to [requestId].
export default async function NewPatientRequestPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <NewPatientRequestView />;
}
