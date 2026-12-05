'use client';

import { AlertCircle, CheckCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils/cn';
import { tokens } from '@/components/ui/tokens';

/**
 * Profile Completeness Indicator
 * Shows progress bar with missing fields list
 */
export function ProfileCompleteness({ completeness, identityStatus }) {
  const t = useTranslations('patient.profile');

  if (!completeness) return null;

  const { percentage = 0, missingFields = [] } = completeness;
  const isComplete = percentage === 100;

  return (
    <div className="rounded-2xl border p-4 sm:p-5" style={{ backgroundColor: `hsl(var(--surface))` }}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className={cn('text-sm font-semibold', tokens.text)}>
              {t('completeness.title')}
            </h3>
            {isComplete && (
              <CheckCircle className="size-4" style={{ color: 'hsl(var(--success))' }} />
            )}
          </div>

          {/* Progress bar */}
          <div className="relative h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'hsl(var(--surface-alt))' }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${percentage}%`,
                backgroundColor: isComplete ? 'hsl(var(--success))' : 'hsl(var(--brand))',
              }}
            />
          </div>

          {/* Percentage text */}
          <p className={cn('mt-2 text-xs', tokens.textSecondary)}>
            {percentage}% {t('completeness.complete')}
          </p>
        </div>

        {/* Identity status badge */}
        <div className="shrink-0">
          {identityStatus === 'verified' ? (
            <div className="flex flex-col items-center gap-1">
              <div className="rounded-full bg-green-100 p-2">
                <CheckCircle className="size-5 text-green-700" />
              </div>
              <span className={cn('text-xs font-semibold text-green-700')}>
                {t('identity.verified')}
              </span>
            </div>
          ) : identityStatus === 'pending' ? (
            <div className="flex flex-col items-center gap-1">
              <div className="rounded-full bg-amber-100 p-2">
                <AlertCircle className="size-5 text-amber-700" />
              </div>
              <span className={cn('text-xs font-semibold text-amber-700')}>
                {t('identity.pending')}
              </span>
            </div>
          ) : identityStatus === 'rejected' ? (
            <div className="flex flex-col items-center gap-1">
              <div className="rounded-full bg-red-100 p-2">
                <AlertCircle className="size-5 text-red-700" />
              </div>
              <span className={cn('text-xs font-semibold text-red-700')}>
                {t('identity.rejected')}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {/* Missing fields list */}
      {missingFields.length > 0 && (
        <div className="mt-3 pt-3 border-t" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className={cn('text-xs font-semibold mb-2', tokens.textMuted)}>
            {t('completeness.missing')} ({missingFields.length})
          </p>
          <ul className={cn('space-y-1 text-xs', tokens.textSecondary)}>
            {missingFields.map((field) => (
              <li key={field} className="flex items-center gap-2">
                <span>•</span>
                <span>{t(`fields.${field}`)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
