'use client';

import { CalendarClock, ChevronLeft, FileText, MapPinned, Send, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { setupStepRoute, PROVIDER_ROUTES } from '../../constants/routes';
import { useProviderStatus } from '../../hooks/useProviderStatus';
import { accentTags } from '../common/accent';
import { PageHeader } from '../common/PageHeader';
import { ProgressRing } from '../common/ProgressRing';
import { QueryError } from '../common/QueryError';
import { PageSkeleton } from '../common/Skeletons';
import { StatusBadge } from '../common/StatusBadge';
import { AssessmentsCard } from './AssessmentsCard';
import { ProviderIdentityCard } from './ProviderIdentityCard';
import { AdvisoryPrivacyCard } from '@/features/patient-profile/components/AdvisoryPrivacyCard';
import { ApplicationStatusCard } from './ApplicationStatusCard';

const ICONS = { profile: UserRound, areas: MapPinned, schedule: CalendarClock, documents: FileText, submit: Send };
const STATUS_TONE = { done: 'success', partial: 'info', todo: 'neutral', action: 'warning' };

/** /provider/setup — the five steps, how far each is, and the application status once sent. */
export function SetupOverview() {
  const t = useTranslations('provider.setup');
  const status = useProviderStatus();
  const { progress, application, profile } = status;

  if (status.isLoading) return <PageSkeleton />;
  if (status.isError) return <QueryError error={status.error} onRetry={status.refetch} />;

  return (
    <div className="mx-auto w-full max-w-[880px]">
      <PageHeader title={t.rich('overview.title', accentTags)} subtitle={t('overview.subtitle')} />

      {application ? <ApplicationStatusCard application={application} interviewPassed={Boolean(status.verification?.interview?.passed)} className="mb-6" /> : null}

      {application && ['submitted','under_review','interview_required'].includes(application.status) ? <ProviderIdentityCard /> : <div className="mb-6"><AdvisoryPrivacyCard role="provider" /></div>}

      {status.verification && <section className={cn('mb-6 rounded-2xl border p-5', tokens.surface, tokens.border)}>
        <h2 className={cn('font-semibold', tokens.text)}>{t('registration.reviewTitle')}</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2">
          {status.verification.stages.map(stage => <li key={stage.key} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3',tokens.border)}><span>{t(`registration.stage.${stage.key}`)}</span><StatusBadge tone={stage.status === 'completed' ? 'success' : stage.status === 'current' ? 'brand' : 'neutral'}>{t(`registration.state.${stage.status}`)}</StatusBadge></li>)}
        </ol>
        <p className={cn('mt-4 text-sm', tokens.textSecondary)}>{t('registration.reviewCounts', {approved:status.verification.documents.approved,required:status.verification.documents.required,rejected:status.verification.documents.rejected})}</p>
        {profile?.isApproved && status.verification.services ? (
          <div className={cn('mt-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between', tokens.border, tokens.surfaceAlt)}>
            <div className="min-w-0">
              <p className={cn('text-sm font-semibold', tokens.text)}>{t('registration.servicesNextTitle')}</p>
              <p className={cn('mt-0.5 text-xs', tokens.textSecondary)}>
                {t('registration.servicesSummary', {
                  approved: status.verification.services.approved ?? 0,
                  inProgress: status.verification.services.inProgress ?? 0,
                  rejected: status.verification.services.rejected ?? 0,
                })}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={PROVIDER_ROUTES.services} className={cn('inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold', tokens.fillBrandSoft, tokens.textBrand)}>
                {t('registration.browseServices')}
              </Link>
              <Link href={PROVIDER_ROUTES.applications} className={cn('inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold', tokens.border, tokens.text)}>
                {t('registration.trackServices')}
              </Link>
              <Link href={PROVIDER_ROUTES.assessments} className={cn('inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold', tokens.border, tokens.text)}>
                {t('registration.practicalAssessments')}
              </Link>
            </div>
          </div>
        ) : null}
      </section>}
      {profile && <AssessmentsCard verification={status.verification} className="mb-6" />}
      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:items-start">
        <aside className={cn('flex items-center gap-4 rounded-2xl border p-5 md:flex-col md:items-start', tokens.surface, tokens.border)}>
          <ProgressRing value={progress.percent} size={84} stroke={6} label={t('overview.percent', { percent: progress.percent })} />
          <div>
            <p className={cn('text-base leading-6 font-semibold', tokens.text)}>{t('overview.percent', { percent: progress.percent })}</p>
            <p className={cn('mt-1 text-sm leading-5 text-pretty', tokens.textSecondary)}>{t('overview.note')}</p>
          </div>
        </aside>

        <ol className={cn('divide-y rounded-2xl border', tokens.divideLine, tokens.surface, tokens.border)}>
          {progress.steps.map((step, index) => {
            const Icon = ICONS[step.key];
            const locked = step.key !== 'profile' && !profile;
            const content = (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-[10px]',
                    step.status === 'done' ? cn(tokens.fillBrandSoft, tokens.textBrand) : cn(tokens.surfaceAlt, tokens.textSecondary),
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-sm leading-5 font-semibold', tokens.text)}>
                    <span className={tokens.textMuted}>{index + 1}. </span>
                    {t(`steps.${step.key}.title`)}
                  </span>
                  <span className={cn('mt-0.5 block text-sm leading-5', tokens.textSecondary)}>{t(`steps.${step.key}.description`)}</span>
                </span>
                <StatusBadge tone={STATUS_TONE[step.status]} className="hidden sm:inline-flex">
                  {t(`steps.status.${step.status}`)}
                </StatusBadge>
                <ChevronLeft aria-hidden="true" className={cn('size-5 shrink-0 ltr:rotate-180', tokens.textMuted)} />
              </>
            );
            return (
              <li key={step.key}>
                {locked ? (
                  <div aria-disabled="true" className="flex items-center gap-3.5 p-4 opacity-60 sm:px-5">
                    {content}
                  </div>
                ) : (
                  <Link
                    href={setupStepRoute(step.key)}
                    className={cn('flex items-center gap-3.5 p-4 transition-colors first:rounded-t-2xl sm:px-5', tokens.hoverFill, tokens.focusRing)}
                  >
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
