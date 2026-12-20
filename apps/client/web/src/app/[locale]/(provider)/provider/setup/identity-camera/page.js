import { PatientCameraCapturePage } from '@/features/patient-profile/pages/PatientCameraCapturePage';
export const metadata = { title: 'Secure provider identity camera', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default function Page() { return <PatientCameraCapturePage role="provider" />; }
