import { setRequestLocale } from 'next-intl/server';
import { AvailabilityView } from '@/features/provider/components/availability/AvailabilityView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'availability');

export default async function ProviderAvailabilityPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AvailabilityView />;
}
