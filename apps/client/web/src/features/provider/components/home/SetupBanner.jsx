'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { ProgressRing } from '../common/ProgressRing';
import { StepBars } from './StepBars';

const FRAME = {
  brand: tokens.border,
  info: tokens.border,
  success: tokens.border,
  warning: tokens.attentionBorder,
  error: tokens.attentionBorder,
};

/**
 * The top message on the home page: how ready the account is (X%) and one link to the next thing to do.
 * Shown until the account is live (approved + at least one published service).
 */
export function SetupBanner({ progress, account, className }) {
  const t = useTranslations('provider.banner');
  const ts = useTranslations('provider.setup.steps');
  const { state, href } = account;
  const showRing = state === 'start' || state === 'incomplete' || state === 'ready' || state === 'needs_action';
  const remaining = progress.steps.filter((step) => step.status !== 'done').length;

  return (
    <section
      aria-labelledby="setup-banner-title"
      className={cn('pv-banner relative overflow-hidden rounded-2xl border p-4 sm:p-5', tokens.surface, FRAME[account.tone] ?? tokens.border, className)}
    >
      <div aria-hidden="true" className="pv-banner-shapes">
        <span className="pv-shape pv-shape--arch" />
        <span className="pv-shape pv-shape--circle" />
      </div>

      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
        {showRing ? (
          <ProgressRing value={progress.percent} size={60} label={t('percentLabel', { percent: progress.percent })} />
        ) : null}

        <div className="min-w-0 flex-1">
          <h2 id="setup-banner-title" className={cn('text-base leading-6 font-semibold text-pretty', tokens.text)}>
            {t(`${state}.title`, { percent: progress.percent })}
          </h2>
          <p className={cn('mt-0.5 text-sm leading-5 text-pretty', tokens.textSecondary)}>
            {state === 'rejected' && account.reason
              ? t('rejected.withReason', { reason: account.reason })
              : t(`${state}.body`, {
                  remaining,
                  step: progress.nextStep ? ts(`${progress.nextStep}.title`) : '',
                })}
          </p>
        </div>

        {href ? (
          <Link href={href} className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'w-full shrink-0 sm:w-auto')}>
            {t(`${state}.cta`, { step: progress.nextStep ? ts(`${progress.nextStep}.short`) : '' })}
            <ArrowLeft aria-hidden="true" className="size-4 ltr:rotate-180" strokeWidth={2} />
          </Link>
        ) : null}
      </div>

      {showRing ? <StepBars steps={progress.steps} className="relative mt-4" /> : null}
    </section>
  );
}
