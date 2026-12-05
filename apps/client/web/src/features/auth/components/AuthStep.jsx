'use client';

import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useAuthFlow } from '../hooks/useAuthFlow';
import { StepProgress } from './StepProgress';

export const STEP_TITLE_ID = 'auth-step-title';

/**
 * One step = one question and one primary action, centered like the rest of the flow.
 * lead: what sits above the title (mosaic strip, featured icon, badge).
 * Focus moves to the title after each step change.
 */
export function AuthStep({ lead, title, subtitle, backHref, backLabel, step, footer, children }) {
  const t = useTranslations('auth.header');
  const flow = useAuthFlow();
  const titleRef = useRef(null);
  const { navCount } = flow;

  useEffect(() => {
    if (navCount > 0) titleRef.current?.focus();
  }, [navCount]);

  return (
    <section aria-labelledby={STEP_TITLE_ID} className="flex flex-col">
      <header className="flex flex-col items-center text-center">
        {lead}
        <h1
          id={STEP_TITLE_ID}
          ref={titleRef}
          tabIndex={-1}
          className={cn('text-[30px] leading-[40px] font-semibold tracking-tight text-balance outline-none', tokens.text)}
        >
          {title}
        </h1>
        {subtitle ? (
          <p className={cn('mt-3 text-base leading-6 text-pretty', tokens.textSecondary)}>{subtitle}</p>
        ) : null}
      </header>

      <div className="mt-8">{children}</div>

      {footer ? <div className="mt-8 flex flex-col items-center gap-4 text-center">{footer}</div> : null}

      {backHref ? (
        <button
          type="button"
          onClick={() => flow.back(backHref)}
          className={cn(
            'mx-auto mt-8 flex items-center gap-1.5 rounded-md text-sm leading-5 font-semibold transition-colors',
            tokens.quietLink,
            tokens.focusRing,
          )}
        >
          <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={2} />
          {backLabel ?? t('back')}
        </button>
      ) : null}

      {step ? <StepProgress current={step.current} total={step.total} /> : null}
    </section>
  );
}
