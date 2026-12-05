import { setRequestLocale } from 'next-intl/server';
import { VerifyScreen } from '@/features/auth/components/screens/VerifyScreen';
import { authMetadata } from '@/features/auth/services/auth-page';

export const generateMetadata = authMetadata('verify');

// The verify screen is reachable by signed-in unverified users (freshly registered)
// and by signed-out users (login blocked with UNVERIFIED). We intentionally skip the
// redirectSignedInUser guard that other auth pages use.
export default async function VerifyPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <VerifyScreen />;
}
