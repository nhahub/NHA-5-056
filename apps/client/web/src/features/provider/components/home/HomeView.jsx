'use client';

import { MarketplaceLink } from '@/features/booking/components/MarketplaceLink';
import { useDirectRequests } from '@/features/booking/hooks/useDirectRequests';
import { ScheduleLink } from '../schedule/ScheduleLink';
import { Skeleton } from '@/components/ui/Skeleton';
import { useMyRequests } from '../../hooks/useRequests';
import { useProviderStatus } from '../../hooks/useProviderStatus';
import { nextVisit, pendingRequests } from '../../lib/visits';
import { QueryError } from '../common/QueryError';
import { useProviderSession } from '../shell/session-context';
import { HomeHero } from './HomeHero';
import { NextVisitCard } from './NextVisitCard';
import { RequestsInbox } from './RequestsInbox';
import { SetupBanner } from './SetupBanner';
import { StatsRow } from './StatsRow';

function HomeSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <Skeleton className="h-[260px] w-full rounded-[28px] sm:h-[300px]" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  );
}

/** Provider home: hero with the hanging badge, setup progress, the "new for you" inbox, next visit and numbers. */
export function HomeView() {
  const user = useProviderSession();
  const status = useProviderStatus();
  const { profile, progress, account, approvedServiceCount } = status;
  const approved = Boolean(profile?.isApproved);
  const requestsQuery = useMyRequests(approved);
  const requests = requestsQuery.data ?? [];
  // same query (and cache) as the nav badge and the requests page
  const directQuery = useDirectRequests({ scope: 'open', page: 1, limit: 20 }, approved);
  const direct = (directQuery.data?.requests ?? []).filter((request) => request.awaitingResponse);

  if (status.isLoading) return <HomeSkeleton />;
  if (status.isError) return <QueryError error={status.error} onRetry={status.refetch} />;

  return (
    <>
      <HomeHero profile={profile} fallbackName={user?.fullName} />
      <ScheduleLink />
      <MarketplaceLink enabled={approved && approvedServiceCount > 0} />

      {account.state !== 'live' ? <SetupBanner progress={progress} account={account} className="mb-6" /> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <RequestsInbox
          requests={pendingRequests(requests)}
          direct={direct}
          directCount={directQuery.data?.counts?.awaiting ?? 0}
          account={account}
          query={requestsQuery}
          directQuery={approved ? directQuery : null}
        />
        <div className="flex flex-col gap-6">
          <NextVisitCard visit={nextVisit(requests)} />
          <StatsRow profile={profile} requests={requests} approvedServiceCount={approvedServiceCount} />
        </div>
      </div>
    </>
  );
}
