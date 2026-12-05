'use client';

import { History, Inbox, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { REQUEST_STATUS } from '../../constants/statuses';
import { useProviderProfile } from '../../hooks/useProviderProfile';
import { useMyRequests } from '../../hooks/useRequests';
import { pendingRequests } from '../../lib/visits';
import { accentTags } from '../common/accent';
import { EmptyState } from '../common/EmptyState';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '../common/Tabs';
import { RequestCard } from './RequestCard';

const CLOSED = new Set([REQUEST_STATUS.REJECTED, REQUEST_STATUS.CANCELLED, REQUEST_STATUS.EXPIRED]);

/** /provider/requests — new bookings to answer, and the ones that were declined or cancelled. */
export function RequestsView() {
  const t = useTranslations('provider.requests');
  const profileQuery = useProviderProfile();
  const approved = Boolean(profileQuery.data?.profile?.isApproved);
  const query = useMyRequests(approved);
  const all = query.data ?? [];
  const fresh = pendingRequests(all);
  const closed = all.filter((item) => CLOSED.has(item.status));

  const header = <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} />;

  if (profileQuery.isPending || (approved && query.isPending)) {
    return (
      <>
        {header}
        <ListSkeleton rows={3} />
      </>
    );
  }
  if (profileQuery.isError) return <QueryError error={profileQuery.error} onRetry={profileQuery.refetch} />;
  if (!approved) {
    return (
      <>
        {header}
        <EmptyState
          icon={Lock}
          title={t('locked.title')}
          description={t('locked.body')}
          action={
            <Link href={PROVIDER_ROUTES.setup} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {t('locked.cta')}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      {header}
      {query.isError && !query.data ? <QueryError error={query.error} onRetry={query.refetch} className="mb-4" /> : null}
      <TabsRoot defaultValue="new">
        <TabsList label={t('tabsLabel')}>
          <TabsTrigger value="new" count={fresh.length}>
            {t('tabs.new')}
          </TabsTrigger>
          <TabsTrigger value="closed">{t('tabs.closed')}</TabsTrigger>
        </TabsList>
        <TabsContent value="new">
          {fresh.length ? (
            <ul className="grid gap-4 xl:grid-cols-2" aria-live="polite">
              {fresh.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Inbox} title={t('empty.title')} description={t('empty.body')} />
          )}
        </TabsContent>
        <TabsContent value="closed">
          {closed.length ? (
            <ul className="grid gap-4 xl:grid-cols-2">
              {closed.map((request) => (
                <RequestCard key={request.id} request={request} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={History} title={t('emptyClosed.title')} description={t('emptyClosed.body')} />
          )}
        </TabsContent>
      </TabsRoot>
    </>
  );
}
