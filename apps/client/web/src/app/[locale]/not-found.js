'use client';

import '@/features/provider/styles/provider.css';
import { Compass } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { PublicHeader } from '@/features/provider/components/public/PublicHeader';
import { SiteFooter } from '@/features/site/components/SiteFooter';
import { Link } from '@/i18n/navigation';

export default function LocaleNotFound() {
  const locale = useLocale();
  const t = useTranslations('common.notFound');

  return (
    <div className="tg-page flex min-h-dvh flex-col bg-background font-sans text-content">
      <PublicHeader />
      <main id="main" className="mx-auto flex w-full max-w-[1120px] flex-1 items-center justify-center px-4 py-16">
        <EmptyState
          icon={Compass}
          title={t('title')}
          description={t('body')}
          action={
            <Link href="/" className={buttonVariants({ variant: 'ink', size: 'md' })}>
              {t('cta')}
            </Link>
          }
        />
      </main>
      <SiteFooter locale={locale} />
    </div>
  );
}
