import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ApplicationDetailView } from '@/features/provider/components/applications/ApplicationDetailView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';
import { isObjectId } from '@/features/provider/lib/route-params';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'application');

export default async function ProviderApplicationPage({ params }) {
  const { locale, id } = await params;
  if (!isObjectId(id)) notFound();
  setRequestLocale(locale);
  return <ApplicationDetailView applicationId={id} />;
}
