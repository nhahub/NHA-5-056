import { setRequestLocale } from 'next-intl/server';
import { ProviderSchedule } from '@/features/provider/components/schedule/ProviderSchedule';
import { providerPageMeta } from '@/features/provider/lib/page-meta';
export const generateMetadata = ({ params }) => providerPageMeta(params, 'schedule');
export default async function SchedulePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProviderSchedule />;
}
