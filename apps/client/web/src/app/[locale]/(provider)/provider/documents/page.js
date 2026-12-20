import { setRequestLocale } from 'next-intl/server';
import { DocumentsView } from '@/features/provider/components/documents/DocumentsView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'documents');

export default async function ProviderDocumentsPage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <DocumentsView />;
}
