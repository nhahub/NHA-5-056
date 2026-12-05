'use client';

import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Quiet bars under the step; the current one is longer. Screen readers hear "step 1 of 3". */
export function StepProgress({ current, total }) {
  const t = useTranslations('auth.header');

  return (
    <div className="mt-10 flex justify-center">
      <span className="sr-only">{t('stepOf', { current, total })}</span>
      <div aria-hidden="true" className="flex items-center gap-2">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 rounded-full transition-[width,background-color] duration-300 ease-out',
              index < current ? tokens.progressDone : tokens.progressTodo,
              index === current - 1 ? 'w-8' : 'w-4',
            )}
          />
        ))}
      </div>
    </div>
  );
}
