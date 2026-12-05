import { setRequestLocale } from 'next-intl/server';
import { SetupOverview } from '@/features/provider/components/setup/SetupOverview';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'setup');

export default async function ProviderSetupPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SetupOverview />;
}
