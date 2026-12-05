'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { REQUEST_STATUS } from '../../constants/statuses';

const STEPS = [REQUEST_STATUS.CONFIRMED, "provider_on_the_way", "arrived", REQUEST_STATUS.IN_PROGRESS, REQUEST_STATUS.COMPLETED];

/** accepted → confirmed → in progress → completed, as four bars with labels. */
export function VisitSteps({ status }) {
  const t = useTranslations('provider.visits.steps');
  const current = STEPS.indexOf(["accepted", "upcoming"].includes(status) ? "confirmed" : status);
  if (current < 0) return null;

  return (
    <ol className="grid grid-cols-5 gap-2" aria-label={t('label')}>
      {STEPS.map((step, index) => {
        const done = index < current || status === REQUEST_STATUS.COMPLETED;
        const active = index === current && status !== REQUEST_STATUS.COMPLETED;
        return (
          <li key={step} className="flex min-w-0 flex-col gap-1.5" aria-current={active ? 'step' : undefined}>
            <span className={cn('h-1.5 rounded-full', done || active ? tokens.progressValue : tokens.progressTrack, active && 'opacity-60')} />
            <span className={cn('flex items-center gap-1 break-words text-[11px]', done || active ? tokens.text : tokens.textMuted)}>
              {done ? <Check aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2.5} /> : null}
              {t(step)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
