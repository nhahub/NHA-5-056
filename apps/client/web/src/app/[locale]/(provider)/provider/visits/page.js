import { setRequestLocale } from 'next-intl/server';
import { VisitsView } from '@/features/provider/components/visits/VisitsView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'visits');

export default async function ProviderVisitsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <VisitsView />;
}
