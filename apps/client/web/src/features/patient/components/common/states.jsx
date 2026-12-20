'use client';

import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { patientTokens } from '../../styles/patient-tokens';

/** A grey pulsing block shown while data loads. */
export function Skeleton({ className }) {
  return <span aria-hidden="true" className={cn('block rounded-md', patientTokens.skeleton, className)} />;
}

/** Shown when a request fails: a short message and a retry button. */
export function ErrorNote({ onRetry }) {
  const t = useTranslations('patient.errors');
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p className={cn('text-sm leading-5', tokens.textMuted)}>{t('load')}</p>
      <button
        type="button"
        onClick={onRetry}
        className={cn(
          'inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold',
          patientTokens.secondaryButton,
          tokens.focusRing,
        )}
      >
        {t('retry')}
      </button>
    </div>
  );
}

/** Title row shared by the two bottom panels. */
export function PanelHeader({ title, hint }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-base leading-6 font-semibold">{title}</h2>
      {hint ? (
        <span className={cn('font-mono text-xs leading-4 font-medium', tokens.textMuted)}>{hint}</span>
      ) : null}
    </div>
  );
}
