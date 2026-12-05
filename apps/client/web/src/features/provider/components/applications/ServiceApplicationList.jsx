'use client';

import { ClipboardList } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMyServiceApplications } from '../../hooks/useServiceCatalog';
import { EmptyState } from '../common/EmptyState';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { ApplicationCard } from './ApplicationCard';

/** The provider's own service applications, filtered by lifecycle group (open | approved | closed | all). */
export function ServiceApplicationList({ status = 'all' }) {
  const t = useTranslations('provider.applications');
  const query = useMyServiceApplications(status);

  if (query.isPending) return <ListSkeleton rows={2} />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;

  const items = query.data ?? [];
  if (!items.length) {
    return <EmptyState icon={ClipboardList} title={t('empty.title')} description={t('empty.body')} />;
  }
  return (
    <ul className="grid gap-4 xl:grid-cols-2" aria-live="polite">
      {items.map((application) => (
        <li key={application.id} className="h-full">
          <ApplicationCard application={application} />
        </li>
      ))}
    </ul>
  );
}
