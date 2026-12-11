'use client';

import { ArrowLeft, Inbox, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants, inkLink } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { EmptyState } from '../common/EmptyState';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { DirectInboxItem } from './DirectInboxItem';
import { InboxItem } from './InboxItem';

const PREVIEW_COUNT = 4;

/**
 * "جديد ليك": the bordered inbox of what waits for this provider's answer — direct requests patients sent them
 * (with the time left to answer) first, then older-style bookings waiting for confirmation. It refreshes on its
 * own every 20s. Before the account is live it explains when requests will start to arrive.
 */
export function RequestsInbox({ requests, direct = [], directCount = 0, account, query, directQuery = null }) {
  const t = useTranslations('provider.inbox');
  const live = account.state === 'live';
  const waiting = live ? Math.max(directCount, direct.length) + requests.length : 0;
  const loading = query.isPending || Boolean(directQuery?.isPending);
  const failed = [query, directQuery].filter((item) => item?.isError && !item.data);
  const items = [
    ...direct.map((request) => ({ key: `direct:${request.id}`, node: <DirectInboxItem key={`direct:${request.id}`} request={request} /> })),
    ...requests.map((request) => ({ key: `booking:${request.id}`, node: <InboxItem key={`booking:${request.id}`} request={request} /> })),
  ];

  let body;
  if (!live) {
    const lockedBodyKey =
      account.state === 'service_in_progress'
        ? 'serviceInProgress'
        : account.state === 'add_service'
          ? 'addService'
          : 'notApproved';
    const lockedCtaKey =
      account.state === 'service_in_progress'
        ? 'trackApplicationsCta'
        : account.state === 'add_service'
          ? 'addServiceCta'
          : 'setupCta';
    body = (
      <EmptyState
        compact
        icon={Lock}
        title={t('locked.title')}
        description={t(`locked.${lockedBodyKey}`)}
        action={
          account.href ? (
            <Link href={account.href} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {t(`locked.${lockedCtaKey}`)}
            </Link>
          ) : null
        }
      />
    );
  } else if (loading) {
    body = <ListSkeleton rows={2} />;
  } else if (failed.length && !items.length) {
    body = <QueryError error={failed[0].error} onRetry={() => failed.forEach((item) => item.refetch())} />;
  } else if (!items.length) {
    body = <EmptyState compact icon={Inbox} title={t('empty.title')} description={t('empty.body')} />;
  } else {
    body = (
      <>
        {failed.length ? <QueryError className="mb-4" error={failed[0].error} onRetry={() => failed.forEach((item) => item.refetch())} /> : null}
        <ul className={cn('divide-y', tokens.divideLine)}>{items.slice(0, PREVIEW_COUNT).map((item) => item.node)}</ul>
      </>
    );
  }

  return (
    <section
      aria-labelledby="inbox-title"
      className={cn('rounded-2xl border', tokens.surface, waiting ? tokens.attentionBorder : tokens.border)}
    >
      <header className={cn('flex items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-5', tokens.border)}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className={cn('pv-live-dot', tokens.textBrand, live && 'pv-live-dot--on')} />
          <h2 id="inbox-title" className={cn('truncate text-base leading-6 font-semibold', tokens.text)}>
            {t('title')}
          </h2>
          {waiting ? (
            <span className={cn('rounded-full px-2 text-xs leading-5 font-semibold tabular-nums', tokens.countBadge)}>
              {waiting}
            </span>
          ) : null}
        </div>
        {live ? <p className={cn('hidden text-xs sm:block', tokens.textMuted)}>{t('autoRefresh')}</p> : null}
      </header>

      <div className="px-4 py-4 sm:px-5" aria-live="polite" aria-busy={live && (query.isFetching || directQuery?.isFetching) ? true : undefined}>
        {body}
      </div>

      {live && waiting > PREVIEW_COUNT ? (
        <footer className={cn('border-t px-4 py-3 sm:px-5', tokens.border)}>
          <Link href={direct.length ? { pathname: PROVIDER_ROUTES.requests, query: { tab: 'direct' } } : PROVIDER_ROUTES.requests} className={cn(inkLink, 'inline-flex items-center gap-1.5 text-sm')}>
            {t('seeAll', { count: waiting })}
            <ArrowLeft aria-hidden="true" className="size-4 ltr:rotate-180" strokeWidth={2} />
          </Link>
        </footer>
      ) : null}
    </section>
  );
}
