import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { VisitDetail } from '@/features/provider/components/visits/VisitDetail';
import { providerPageMeta } from '@/features/provider/lib/page-meta';
import { isObjectId } from '@/features/provider/lib/route-params';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'visit');

export default async function VisitPage({ params }) {
  const { locale, id } = await params;
  if (!isObjectId(id)) notFound();
  setRequestLocale(locale);
  return <VisitDetail id={id} />;
}
