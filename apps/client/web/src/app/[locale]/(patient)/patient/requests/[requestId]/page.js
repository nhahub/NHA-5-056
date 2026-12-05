import { setRequestLocale, getTranslations } from 'next-intl/server';
import { PatientRequestDetail } from '@/features/service-requests/components/PatientRequestDetail';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.offers' });
  return { title: t('requestDetails') };
}

export default async function RequestPage({ params }) {
  const { locale, requestId } = await params;
  setRequestLocale(locale);
  return <PatientRequestDetail key={requestId} id={requestId}/>;
}
