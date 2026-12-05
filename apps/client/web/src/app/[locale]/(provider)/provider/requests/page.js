import { setRequestLocale, getTranslations } from 'next-intl/server';
import { ProviderMarketplace } from '@/features/booking/components/ProviderMarketplace';
import { RequestsView } from '@/features/provider/components/requests/RequestsView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'requests');

export default async function ProviderRequestsPage({ params, searchParams }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('provider.marketplace');
  const query = await searchParams;
  const initialOffer = typeof query?.offer === 'string' && /^[0-9a-f]{24}$/i.test(query.offer) ? query.offer : null;
  return <div className="space-y-8"><ProviderMarketplace key={initialOffer || "marketplace"} initialOffer={initialOffer} /><details className="rounded-xl border border-line p-4"><summary className="cursor-pointer font-semibold">{t('bookingInbox')}</summary><div className="mt-4"><RequestsView /></div></details></div>;
}
