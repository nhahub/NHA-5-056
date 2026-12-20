import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { ServiceEditor } from '@/features/provider/components/services/ServiceEditor';
import { providerPageMeta } from '@/features/provider/lib/page-meta';
import { isObjectId } from '@/features/provider/lib/route-params';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'services');

export default async function EditServicePage({ params }) {
  const { locale, id } = await params;
  if (!isObjectId(id)) notFound();
  setRequestLocale(locale);
  return <ServiceEditor serviceId={id} />;
}
