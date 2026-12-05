import { setRequestLocale } from 'next-intl/server';
import { ApplicationsView } from '@/features/provider/components/applications/ApplicationsView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'applications');

export default async function ProviderApplicationsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ApplicationsView />;
}
