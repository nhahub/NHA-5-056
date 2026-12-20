'use client';

import { CircleCheck, LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { documentGroup } from '../../lib/registration-documents.mjs';
import { useRequirements } from '../../hooks/useDocuments';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { DocumentRow } from './DocumentRow';
import { SmartDocumentPanel } from './SmartDocumentPanel';

// What the provider has to do comes first; inside each group the documents keep the admin's order.
const GROUPS = ['action', 'review', 'accepted', 'optional'];
const COUNT_LOOK = {
  action: [tokens.fillErrorSoft, tokens.textError],
  review: [tokens.fillInfoSoft, tokens.textInfo],
  accepted: [tokens.fillSuccessSoft, tokens.textSuccess],
};

/**
 * The documents the admin set for the provider's type (the same names and order the admin reviews), grouped by what
 * the provider has to do: needs action, in review, approved, optional. Files stay private to the review team.
 */
export function DocumentsPanel({ enabled = true }) {
  const t = useTranslations('provider.documents');
  const query = useRequirements(enabled);

  if (query.isPending) return <ListSkeleton rows={4} />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;

  const items = query.data ?? [];
  const grouped = Object.fromEntries(GROUPS.map((group) => [group, []]));
  items.forEach((item) => grouped[documentGroup(item)].push(item));

  const required = items.filter((item) => item.required);
  const sent = required.filter((item) => documentGroup(item) !== 'action').length;
  const percent = required.length ? Math.round((sent / required.length) * 100) : 100;
  const allSent = required.length > 0 && sent === required.length;

  return (
    <div className="flex flex-col gap-4">
      <div className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
        <div className="flex items-baseline justify-between gap-3">
          <p className={cn('text-sm leading-5 font-semibold', tokens.text)}>{t('meter', { sent, total: required.length })}</p>
          <p className={cn('text-sm tabular-nums', tokens.textMuted)}>{percent}%</p>
        </div>
        <div
          className={cn('mt-2.5 h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={t('meter', { sent, total: required.length })}
        >
          <div className={cn('h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none', tokens.progressValue)} style={{ width: `${percent}%` }} />
        </div>
        {items.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {Object.entries(COUNT_LOOK).map(([group, [fill, text]]) =>
              grouped[group].length ? (
                <li key={group} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums', fill, text)}>
                  {t(`counts.${group}`, { count: grouped[group].length })}
                </li>
              ) : null,
            )}
          </ul>
        )}
        <p className={cn('mt-3 flex items-start gap-2 text-xs leading-[18px]', tokens.textMuted)}>
          <LockKeyhole aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={1.75} />
          {t('privacy')}
        </p>
      </div>

      <SmartDocumentPanel items={items} />

      {!items.length && (
        <div className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
          <p className={tokens.textSecondary}>{t('registration.noDocuments')}</p>
        </div>
      )}

      {allSent && !grouped.action.length && (
        <div className={cn('flex items-start gap-3 rounded-2xl p-4 sm:p-5', tokens.fillSuccessSoft)} role="status">
          <CircleCheck aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textSuccess)} strokeWidth={2} />
          <div>
            <p className={cn('font-semibold', tokens.text)}>{t('allDone.title')}</p>
            <p className={cn('text-sm', tokens.textSecondary)}>{t('allDone.body')}</p>
          </div>
        </div>
      )}

      {GROUPS.map((group) =>
        grouped[group].length ? (
          <section
            key={group}
            aria-labelledby={`documents-${group}`}
            className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, group === 'action' ? tokens.borderError : tokens.border)}
          >
            <header className="mb-1">
              <h2 id={`documents-${group}`} className={cn('flex items-center gap-2 text-base font-semibold', tokens.text)}>
                {t(`groups.${group}.title`)}
                <span className={cn('rounded-full px-2 text-xs font-medium tabular-nums', tokens.surfaceAlt, tokens.textSecondary)}>
                  {grouped[group].length}
                </span>
              </h2>
              <p className={cn('mt-0.5 text-sm', tokens.textMuted)}>{t(`groups.${group}.hint`)}</p>
            </header>
            <ul className={cn('divide-y', tokens.divideLine)}>
              {grouped[group].map((requirement) => (
                <DocumentRow key={requirement.type} requirement={requirement} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
