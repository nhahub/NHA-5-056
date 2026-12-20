import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DashboardView } from '@/features/patient/components/dashboard/DashboardView';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.meta' });
  return { title: t('dashboard') };
}

export default async function PatientDashboardPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <DashboardView />;
}
