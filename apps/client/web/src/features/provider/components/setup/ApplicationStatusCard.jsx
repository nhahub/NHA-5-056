'use client';

import { Check } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { APPLICATION_STATUS, STATUS_TONE } from '../../constants/statuses';
import { formatDate } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';

const TRACK = ['submitted', 'under_review', 'approved'];

/** After sending: where the application is, and what happens next. */
export function ApplicationStatusCard({ application, interviewPassed = false, className }) {
  const t = useTranslations('provider.application');
  const locale = useLocale();
  if (!application) return null;

  const { status } = application;
  const passedInterview = status === APPLICATION_STATUS.INTERVIEW && interviewPassed;
  const displayKey = passedInterview ? 'interview_passed' : status;
  const badgeTone = passedInterview ? 'info' : STATUS_TONE.application[status] ?? 'neutral';
  const current = passedInterview ? 2 : status === APPLICATION_STATUS.INTERVIEW ? 1 : Math.max(0, TRACK.indexOf(status));

  return (
    <section aria-labelledby="application-title" className={cn('rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border, className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="application-title" className={cn('text-base leading-6 font-semibold', tokens.text)}>
          {t('title')}
        </h2>
        <StatusBadge tone={badgeTone}>{t(`status.${displayKey}`)}</StatusBadge>
      </div>
      <p className={cn('mt-1 text-sm leading-5 text-pretty', tokens.textSecondary)}>{t(`body.${displayKey}`)}</p>
      {application.submittedAt ? (
        <p className={cn('mt-1 text-xs', tokens.textMuted)}>
          {t('submittedOn', { date: formatDate(application.submittedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}
        </p>
      ) : null}

      {status === APPLICATION_STATUS.REJECTED ? (
        application.decisionReason ? (
          <Alert tone="error" className="mt-3">
            {t('reason', { reason: application.decisionReason })}
          </Alert>
        ) : null
      ) : status !== APPLICATION_STATUS.DRAFT ? (
        <ol className="mt-4 grid grid-cols-3 gap-2" aria-label={t('trackLabel')}>
          {TRACK.map((step, index) => {
            const done = index < current || status === APPLICATION_STATUS.APPROVED;
            const active = index === current && status !== APPLICATION_STATUS.APPROVED;
            return (
              <li key={step} className="flex min-w-0 flex-col gap-1.5" aria-current={active ? 'step' : undefined}>
                <span className={cn('h-1.5 rounded-full', done || active ? tokens.progressValue : tokens.progressTrack, active && 'opacity-60')} />
                <span className={cn('flex items-center gap-1 truncate text-xs', done || active ? tokens.text : tokens.textMuted)}>
                  {done ? <Check aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={2.5} /> : null}
                  {t(`track.${step === 'under_review' && status === APPLICATION_STATUS.INTERVIEW ? 'interview' : step}`)}
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}
    </section>
  );
}
