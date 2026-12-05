/**
 * Patient Profile Page
 * URL: /[locale]/patient/profile
 * Edit personal information, health info, and submit identity verification
 */

import { PatientProfilePage } from '@/features/patient-profile/pages/PatientProfilePage';

export const metadata = {
  title: 'Profile',
  description: 'Manage your patient profile and verify your identity',
};

export default function Page() {
  return <PatientProfilePage />;
}
