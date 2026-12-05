'use client';

import { LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { invalidDocumentExpiry } from '../../lib/registration-documents.mjs';
import { DOCUMENT_STATUS } from '../../constants/statuses';
import { useRequirements } from '../../hooks/useDocuments';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { DocumentRow } from './DocumentRow';

/** Required documents for the provider's profession, with an "X of Y" meter. Files stay private. */
export function DocumentsPanel({ enabled = true }) {
  const t = useTranslations('provider.documents');
  const query = useRequirements(enabled);

  if (query.isPending) return <ListSkeleton rows={4} />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;

  const items = query.data ?? [];
  const required = items.filter((item) => item.required);
  const sent = required.filter((item) => (item.status === DOCUMENT_STATUS.PENDING || item.status === DOCUMENT_STATUS.APPROVED) && !invalidDocumentExpiry(item)).length;
  const percent = required.length ? Math.round((sent / required.length) * 100) : 100;

  return (
    <div className="flex flex-col gap-4">
      <div className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
        <div className="flex items-baseline justify-between gap-3">
          <p className={cn('text-sm leading-5 font-semibold', tokens.text)}>{t('meter', { sent, total: required.length })}</p>
          <p className={cn('text-sm tabular-nums', tokens.textMuted)}>{percent}%</p>
        </div>
        <div className={cn('mt-2.5 h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}>
          <div className={cn('h-full rounded-full transition-[width] duration-500', tokens.progressValue)} style={{ width: `${percent}%` }} />
        </div>
        <p className={cn('mt-3 flex items-start gap-2 text-xs leading-[18px]', tokens.textMuted)}>
          <LockKeyhole aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={1.75} />
          {t('privacy')}
        </p>
      </div>

      <div className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
        {!items.length && <p className={tokens.textSecondary}>{t('registration.noDocuments')}</p>}
        <ul className={cn('divide-y', tokens.divideLine)}>
          {items.map((requirement) => (
            <DocumentRow key={requirement.type} requirement={requirement} />
          ))}
        </ul>
      </div>
    </div>
  );
}
