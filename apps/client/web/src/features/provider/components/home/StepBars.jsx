'use client';

import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Five thin bars, one per setup step; a half-filled bar means the step is started but not finished. */
export function StepBars({ steps, className }) {
  const t = useTranslations('provider.setup.steps');
  return (
    <ol className={cn('grid grid-cols-5 gap-1.5', className)}>
      {steps.map((step) => (
        <li key={step.key} className="min-w-0">
          <span className={cn('block h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}>
            <span
              className={cn(
                'block h-full rounded-full transition-[width] duration-500',
                step.status === 'action' ? tokens.dotWarning : tokens.progressValue,
              )}
              style={{ width: `${step.status === 'action' ? 100 : Math.round(step.ratio * 100)}%` }}
            />
          </span>
          <span className={cn('mt-1.5 hidden truncate text-xs leading-[18px] sm:block', tokens.textMuted)}>
            {t(`${step.key}.short`)}
          </span>
          <span className="sr-only">{t(`status.${step.status}`)}</span>
        </li>
      ))}
    </ol>
  );
}
