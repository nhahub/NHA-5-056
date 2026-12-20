'use client';

import { Link } from '@/i18n/navigation';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useProviderProfile } from '../../hooks/useProviderProfile';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { PageSkeleton } from '../common/Skeletons';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '../common/Tabs';
import { accentTags } from '../common/accent';
import { ServiceApplicationList } from './ServiceApplicationList';

/** /provider/applications — every service application this provider made, grouped by lifecycle. */
export function ApplicationsView() {
  const t = useTranslations('provider.applications');
  const tw = useTranslations('provider.serviceWorkspace');
  const profileQuery = useProviderProfile();
  const [tab, setTab] = useState('open');

  if (profileQuery.isPending) return <PageSkeleton />;
  if (profileQuery.isError) return <QueryError error={profileQuery.error} onRetry={profileQuery.refetch} />;

  return (
    <>
      <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} actions={<Link href={PROVIDER_ROUTES.services} className="underline">{tw('title')}</Link>} />
      <TabsRoot value={tab} onValueChange={setTab}>
        <TabsList label={t('tabsLabel')}>
          <TabsTrigger value="open">{t('tabs.open')}</TabsTrigger>
          <TabsTrigger value="approved">{t('tabs.approved')}</TabsTrigger>
          <TabsTrigger value="closed">{t('tabs.closed')}</TabsTrigger>
          <TabsTrigger value="all">{t('tabs.all')}</TabsTrigger>
        </TabsList>
        <TabsContent value="open">
          <ServiceApplicationList status="open" />
        </TabsContent>
        <TabsContent value="approved">
          <ServiceApplicationList status="approved" />
        </TabsContent>
        <TabsContent value="closed">
          <ServiceApplicationList status="closed" />
        </TabsContent>
        <TabsContent value="all">
          <ServiceApplicationList status="all" />
        </TabsContent>
      </TabsRoot>
    </>
  );
}
