import { setRequestLocale } from 'next-intl/server';
import { ServicesView } from '@/features/provider/components/services/ServicesView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'services');

export default async function ProviderServicesPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ServicesView />;
}
