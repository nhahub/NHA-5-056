import { setRequestLocale } from 'next-intl/server';
import { ProfileView } from '@/features/provider/components/profile/ProfileView';
import { providerPageMeta } from '@/features/provider/lib/page-meta';

export const generateMetadata = ({ params }) => providerPageMeta(params, 'profile');

export default async function ProviderProfilePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ProfileView />;
}
