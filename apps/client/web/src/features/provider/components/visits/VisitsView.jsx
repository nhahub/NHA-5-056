'use client';

import { CalendarCheck2, CalendarClock, History, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { useNow } from '../../hooks/useNow';
import { useProviderProfile } from '../../hooks/useProviderProfile';
import { useMyRequests } from '../../hooks/useRequests';
import { groupVisits } from '../../lib/visits';
import { accentTags } from '../common/accent';
import { EmptyState } from '../common/EmptyState';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '../common/Tabs';
import { ScheduleLink } from '../schedule/ScheduleLink';
import { VisitCard } from './VisitCard';

const EMPTY_ICONS = { today: CalendarCheck2, upcoming: CalendarClock, past: History };

/** /provider/visits — accepted bookings grouped into today, upcoming and past (Cairo calendar). */
export function VisitsView() {
  const t = useTranslations('provider.visits');
  const now = useNow();
  const profileQuery = useProviderProfile();
  const approved = Boolean(profileQuery.data?.profile?.isApproved);
  const query = useMyRequests(approved);
  const groups = groupVisits(query.data ?? [], now);
  const header = <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} actions={<ScheduleLink />} />;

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
      <TabsRoot defaultValue="today">
        <TabsList label={t('tabsLabel')}>
          {['today', 'upcoming', 'past'].map((key) => (
            <TabsTrigger key={key} value={key} count={key === 'past' ? 0 : groups[key].length}>
              {t(`tabs.${key}`)}
            </TabsTrigger>
          ))}
        </TabsList>
        {['today', 'upcoming', 'past'].map((key) => (
          <TabsContent key={key} value={key}>
            {groups[key].length ? (
              <ul className="grid gap-3 xl:grid-cols-2">
                {groups[key].map((visit) => (
                  <VisitCard key={visit.id} visit={visit} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={EMPTY_ICONS[key]} title={t(`empty.${key}.title`)} description={t(`empty.${key}.body`)} />
            )}
          </TabsContent>
        ))}
      </TabsRoot>
    </>
  );
}
