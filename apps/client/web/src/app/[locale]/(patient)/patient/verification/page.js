/**
 * Patient Identity Verification Page
 * URL: /[locale]/patient/verification
 * Submit identity documents and track verification status
 */

import { PatientVerificationPage } from '@/features/patient-profile/pages/PatientVerificationPage';

export const metadata = {
  title: 'Identity Verification',
  description: 'Verify your identity to access all patient services',
};

export default function Page() {
  return <PatientVerificationPage />;
}
