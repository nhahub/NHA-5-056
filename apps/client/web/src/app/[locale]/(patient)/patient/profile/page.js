/**
 * Patient Profile Page
 * URL: /[locale]/patient/profile
 * Photo, personal details, address, emergency contact and the private medical section
 */

import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PatientProfilePage } from '@/features/patient-profile/pages/PatientProfilePage';

export async function generateMetadata({ params }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'patient.meta' });
  return { title: t('profile') };
}

export default async function Page({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PatientProfilePage />;
}
