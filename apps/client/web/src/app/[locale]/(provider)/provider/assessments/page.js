import { setRequestLocale } from 'next-intl/server';
import { AssessmentsExamsView } from '@/features/provider/components/applications/AssessmentsExamsView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'assessments');

export default async function ProviderAssessmentsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <AssessmentsExamsView />;
}
