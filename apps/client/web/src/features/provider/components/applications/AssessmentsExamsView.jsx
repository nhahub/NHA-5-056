'use client';

import { ClipboardCheck, ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { applicationRoute } from '../../constants/routes';
import { useMyPracticalAssessments, useMyServiceApplications } from '../../hooks/useServiceCatalog';
import { pickLocalized } from '../../lib/catalog';
import { formatDate } from '../../lib/format';
import { accentTags } from '../common/accent';
import { EmptyState } from '../common/EmptyState';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { PageSkeleton } from '../common/Skeletons';
import { PracticalExamPanel } from './PracticalExamPanel';

/** /provider/assessments — Dedicated workspace listing Practical Assessments for the provider's service applications. */
export function AssessmentsExamsView() {
  const t = useTranslations('provider.assessmentsPage');
  const ta = useTranslations('provider.applications');
  const tp = useTranslations('provider.practical');
  const locale = useLocale();

  const practicalQuery = useMyPracticalAssessments();
  const appsQuery = useMyServiceApplications('all');

  if (practicalQuery.isPending || appsQuery.isPending) return <PageSkeleton />;
  if (practicalQuery.isError) return <QueryError error={practicalQuery.error} onRetry={practicalQuery.refetch} />;
  if (appsQuery.isError) return <QueryError error={appsQuery.error} onRetry={appsQuery.refetch} />;

  const practicalExams = practicalQuery.data ?? [];
  const examAppIds = new Set(practicalExams.map((exam) => exam.applicationId).filter(Boolean));
  const pendingPracticalApps = (appsQuery.data ?? []).filter(
    (app) => app.assessment?.type === 'practical' && app.status === 'assessment_pending' && !examAppIds.has(app.id),
  );

  const formatDt = (iso) =>
    iso ? formatDate(iso, locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : null;

  return (
    <>
      <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} />

      {!practicalExams.length && !pendingPracticalApps.length ? (
        <EmptyState icon={ClipboardCheck} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <div className="flex flex-col gap-6">
          {practicalExams.length > 0 ? (
            <section className="flex flex-col gap-4">
              <h2 className={cn('text-base font-semibold', tokens.text)}>{t('practicalSectionTitle')}</h2>
              <div className="grid gap-4">
                {practicalExams.map((exam) => {
                  const serviceName = exam.service ? pickLocalized(exam.service.nameAr, exam.service.nameEn, locale) : '';
                  const appRef = exam.applicationId ? String(exam.applicationId).slice(-6).toUpperCase() : '—';
                  return (
                    <div key={exam.id} className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <p className={cn('text-xs font-medium', tokens.textMuted)}>
                          {serviceName ? `${serviceName} · ` : ''}
                          {t('applicationRef', { ref: appRef })}
                        </p>
                        {exam.applicationId ? (
                          <Link
                            href={applicationRoute(exam.applicationId)}
                            className={cn('inline-flex items-center gap-1 text-xs font-medium', tokens.quietLink)}
                          >
                            {t('openApplication')}
                            <ExternalLink aria-hidden="true" className="size-3" strokeWidth={1.75} />
                          </Link>
                        ) : null}
                      </div>
                      <PracticalExamPanel exam={exam} />
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {pendingPracticalApps.length > 0 ? (
            <section className="flex flex-col gap-4">
              <h2 className={cn('text-base font-semibold', tokens.text)}>{t('pendingSchedulingTitle')}</h2>
              <ul className="grid gap-4 xl:grid-cols-2">
                {pendingPracticalApps.map((app) => {
                  const serviceName = app.service ? pickLocalized(app.service.nameAr, app.service.nameEn, locale) : '';
                  return (
                    <li
                      key={app.id}
                      className={cn('flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5', tokens.surface, tokens.border)}
                    >
                      <div>
                        <p className={cn('text-xs', tokens.textMuted)}>
                          {t('applicationRef', { ref: app.applicationNumber || String(app.id).slice(-6).toUpperCase() })}
                        </p>
                        <h3 className={cn('mt-0.5 text-base font-semibold', tokens.text)}>
                          {serviceName} — {tp('title')}
                        </h3>
                        <p className={cn('mt-1 text-xs', tokens.textSecondary)}>
                          {ta(`status.${app.status}`)}
                          {app.nextExamAt ? ` · ${formatDt(app.nextExamAt)}` : ''}
                        </p>
                      </div>
                      <Link
                        href={applicationRoute(app.id)}
                        className={cn('inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium', tokens.secondaryButton)}
                      >
                        {t('openApplication')}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
