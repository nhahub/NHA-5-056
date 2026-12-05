'use client';

// A client component on purpose: a server not-found can't receive the locale, and reading it from the
// request headers would turn every cached public profile into a dynamic page (next-intl + static rendering).
import { UserRoundX } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { PublicHeader } from '@/features/provider/components/public/PublicHeader';
import { Link } from '@/i18n/navigation';

export default function ProviderNotFound() {
  const t = useTranslations('common.notFound');
  return (
    <>
      <PublicHeader />
      <main id="main" className="mx-auto max-w-[1120px] px-4 py-16">
        <EmptyState
          icon={UserRoundX}
          title={t('providerTitle')}
          description={t('providerBody')}
          action={
            <Link href="/" className={buttonVariants({ variant: 'ink', size: 'md' })}>
              {t('cta')}
            </Link>
          }
        />
      </main>
    </>
  );
}
