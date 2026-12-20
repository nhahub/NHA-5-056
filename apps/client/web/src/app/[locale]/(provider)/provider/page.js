import { setRequestLocale } from 'next-intl/server';
import { HomeView } from '@/features/provider/components/home/HomeView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'home');

export default async function ProviderHomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeView />;
}
