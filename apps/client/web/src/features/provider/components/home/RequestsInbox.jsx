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
import { InboxItem } from './InboxItem';

const PREVIEW_COUNT = 4;

/**
 * "جديد ليك": the bordered inbox of bookings waiting for an answer. It refreshes on its own every 20s.
 * Before the account is live it explains when requests will start to arrive.
 */
export function RequestsInbox({ requests, account, query }) {
  const t = useTranslations('provider.inbox');
  const live = account.state === 'live';
  const waiting = live ? requests.length : 0;

  let body;
  if (!live) {
    body = (
      <EmptyState
        compact
        icon={Lock}
        title={t('locked.title')}
        description={t(`locked.${account.state === 'add_service' ? 'addService' : 'notApproved'}`)}
        action={
          account.href ? (
            <Link href={account.href} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              {t(account.state === 'add_service' ? 'locked.addServiceCta' : 'locked.setupCta')}
            </Link>
          ) : null
        }
      />
    );
  } else if (query.isPending) {
    body = <ListSkeleton rows={2} />;
  } else if (query.isError && !query.data) {
    body = <QueryError error={query.error} onRetry={query.refetch} />;
  } else if (!waiting) {
    body = <EmptyState compact icon={Inbox} title={t('empty.title')} description={t('empty.body')} />;
  } else {
    body = (
      <ul className={cn('divide-y', tokens.divideLine)}>
        {requests.slice(0, PREVIEW_COUNT).map((request) => (
          <InboxItem key={request.id} request={request} />
        ))}
      </ul>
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

      <div className="px-4 py-4 sm:px-5" aria-live="polite" aria-busy={live && query.isFetching ? true : undefined}>
        {body}
      </div>

      {live && waiting > PREVIEW_COUNT ? (
        <footer className={cn('border-t px-4 py-3 sm:px-5', tokens.border)}>
          <Link href={PROVIDER_ROUTES.requests} className={cn(inkLink, 'inline-flex items-center gap-1.5 text-sm')}>
            {t('seeAll', { count: waiting })}
            <ArrowLeft aria-hidden="true" className="size-4 ltr:rotate-180" strokeWidth={2} />
          </Link>
        </footer>
      ) : null}
    </section>
  );
}
