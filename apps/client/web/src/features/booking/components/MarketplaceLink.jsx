'use client';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { bookingApi } from '../api/booking-api';

export function MarketplaceLink({enabled}) {
  const t=useTranslations('provider.marketplace');
  const filters={page:1,limit:1,applicationState:'new',sort:'newest'};
  const q=useQuery({queryKey:['booking','feed',filters],queryFn:({signal})=>bookingApi.feed(filters,signal),enabled,refetchInterval:20000});
  return <section className={cn('mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 sm:p-5',tokens.surface,tokens.border)}>
    <div><h2 className="font-semibold">{t('dashboardTitle')}</h2><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('dashboardHelp')}</p>{enabled&&q.isSuccess&&<p className={cn('mt-2 text-sm font-semibold',tokens.textBrand)}>{t('dashboardCount',{count:q.data.pagination.total})}</p>}</div>
    <Link href="/provider/requests" className={buttonVariants({variant:'secondary',size:'md'})}>{t('dashboardLink')}</Link>
  </section>;
}
