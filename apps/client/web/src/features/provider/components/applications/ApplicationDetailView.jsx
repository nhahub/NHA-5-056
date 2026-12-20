'use client';

import { useState } from 'react';
import { CheckCircle2, Clock, FileText, History, XCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { ServiceDocumentUpload } from '../services/ServiceDocumentUpload';
import { providerApi } from '../../api/provider-api';
import { PROVIDER_ROUTES, serviceRoute } from '../../constants/routes';
import {
  useReplaceApplicationDocument,
  useRespondServiceInfo,
  useServiceApplication,
} from '../../hooks/useServiceCatalog';
import { pickLocalized } from '../../lib/catalog';
import { providerErrorMessage } from '../../lib/error-message';
import { formatDate } from '../../lib/format';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { PageSkeleton } from '../common/Skeletons';
import { StatusBadge } from '../common/StatusBadge';
import { applicationStatusTone } from './status';
import { PracticalExamPanel } from './PracticalExamPanel';

const DOC_TONE = {
  missing: 'warning',
  pending: 'info',
  resubmitted_pending_review: 'brand',
  approved: 'success',
  accepted: 'success',
  rejected: 'error',
};

/** /provider/applications/[id] — service application status, document replacement within the SAME application, practical assessment, and timeline. */
export function ApplicationDetailView({ applicationId }) {
  const t = useTranslations('provider.applications');
  const query = useServiceApplication(applicationId);

  if (query.isPending) return <PageSkeleton />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;

  const application = query.data;
  if (!application) {
    return <PageHeader title={t('notFound')} backHref={PROVIDER_ROUTES.applications} backLabel={t('back')} />;
  }

  return <ApplicationBody application={application} />;
}

function ApplicationBody({ application }) {
  const t = useTranslations('provider.applications');
  const tc = useTranslations('provider.catalog');
  const tw = useTranslations('provider.serviceWorkspace');
  const te = useTranslations('provider');
  const locale = useLocale();
  const respond = useRespondServiceInfo();
  const replaceDoc = useReplaceApplicationDocument();
  const [response, setResponse] = useState('');

  const name = pickLocalized(application.service?.nameAr, application.service?.nameEn, locale);
  const needsAnswer = application.status === 'action_required' || application.status === 'requirements_incomplete';
  const isTerminal = ['approved', 'failed', 'rejected', 'revoked'].includes(application.status);

  const docs = application.documents ?? [];
  const mandatoryDocs = docs.filter((d) => d.required !== false);
  const docsPool = mandatoryDocs;
  const acceptedCount = application.documentsSummary?.approved ?? docsPool.filter((d) => d.state === 'approved').length;
  const totalMandatory = application.documentsSummary?.total ?? docsPool.length;

  const progressIndex = (() => {
    const s = application.status;
    if (isTerminal) return 3;
    if (['assessment_pending', 'assessment_scheduled', 'assessment_in_progress', 'passed'].includes(s)) return 2;
    if (['under_review', 'action_required', 'requirements_incomplete', 'resubmitted_pending_review'].includes(s)) return 1;
    return 0;
  })();

  const onRespond = async () => {
    try {
      await respond.mutateAsync({ id: application.id, response: response.trim() });
      toast.success(t('responded'));
      setResponse('');
    } catch (error) {
      toast.error(providerErrorMessage(error, te));
    }
  };

  return (
    <>
      <PageHeader title={name} subtitle={t('detailSubtitle')} backHref={PROVIDER_ROUTES.applications} backLabel={t('back')} actions={application.service?.id ? <Link href={serviceRoute(application.service.id)} className={tokens.quietLink}>{tw('details')}</Link> : null} />

      <div className="flex flex-col gap-6">
        {/* Application Header & Progress Bar */}
        <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge tone={applicationStatusTone(application.status)}>
                {t(`status.${application.status}`)}
              </StatusBadge>
              <span className={cn('rounded-md border px-2 py-0.5 font-mono text-xs', tokens.border, tokens.textSecondary)}>
                {t('applicationIdLabel')}: #{application.applicationNumber || String(application.id).slice(-6).toUpperCase()}
              </span>
            </div>
            <div className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs', tokens.textSecondary)}>
              <span>
                {t('requestedOn', {
                  date: formatDate(application.requestedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' }),
                })}
              </span>
              {application.approvedAt ? (
                <span>
                  {t('approvedOn', {
                    date: formatDate(application.approvedAt, locale, { day: 'numeric', month: 'long', year: 'numeric' }),
                  })}
                </span>
              ) : null}
            </div>
          </div>

          <ol className="mt-5 grid gap-2 sm:grid-cols-4">
            {[
              { key: 'submitted', label: t('progressSteps.submitted') },
              { key: 'review', label: t('progressSteps.review') },
              { key: 'assessment', label: application.assessment?.type === 'none' ? tw('assessmentNotRequired') : t('progressSteps.assessment') },
              { key: 'decision', label: t('progressSteps.decision') },
            ].map((step, idx) => {
              const done = idx < progressIndex || (idx === 3 && isTerminal && application.status === 'approved');
              const failedStep = idx === 3 && application.status === 'failed';
              const active = idx === progressIndex && !isTerminal;
              return (
                <li
                  key={step.key}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium',
                    failedStep
                      ? 'border-status-error/40 bg-status-error-bg text-status-error'
                      : active
                        ? cn(tokens.fillBrandSoft, tokens.border, tokens.textBrand)
                        : done
                          ? 'border-status-success/40 bg-status-success-bg text-status-success'
                          : cn(tokens.border, tokens.textSecondary),
                  )}
                >
                  {failedStep ? (
                    <XCircle aria-hidden="true" className="size-4 shrink-0" />
                  ) : done ? (
                    <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
                  ) : (
                    <Clock aria-hidden="true" className="size-4 shrink-0" />
                  )}
                  <span>{step.label}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Action Required Banner / Info Request */}
        {application.infoRequest?.message ? (
          <section
            className={cn('rounded-2xl border p-5', tokens.surface, needsAnswer ? tokens.attentionBorder : tokens.border)}
          >
            <h2 className={cn('text-base font-semibold', tokens.text)}>{t('infoRequestTitle')}</h2>
            <p className={cn('mt-2 text-sm leading-6 whitespace-pre-line', tokens.textSecondary)}>{application.infoRequest.message}</p>
            {application.infoRequest.response ? (
              <div className={cn('mt-3 rounded-lg p-3', tokens.surfaceAlt)}>
                <p className={cn('text-xs font-medium', tokens.textSecondary)}>{t('yourAnswer')}</p>
                <p className={cn('mt-1 text-sm', tokens.text)}>{application.infoRequest.response}</p>
              </div>
            ) : needsAnswer ? (
              <div className="mt-3 flex flex-col gap-2">
                <label className="flex flex-col gap-1.5">
                  <span className={cn('text-sm font-medium', tokens.text)}>{t('respondLabel')}</span>
                  <textarea
                    rows={3}
                    value={response}
                    onChange={(event) => setResponse(event.target.value)}
                    maxLength={2000}
                    placeholder={t('respondPlaceholder')}
                    className={cn('w-full rounded-lg border bg-surface p-3 text-sm', tokens.borderInput, tokens.text, tokens.placeholder, tokens.fieldFocus)}
                  />
                </label>
                <Button size="sm" className="self-start" onClick={onRespond} loading={respond.isPending} disabled={!response.trim()}>
                  {t('respond')}
                </Button>
              </div>
            ) : null}
          </section>
        ) : null}

        {application.rejectionReason ? (
          <Alert tone="error">{t('rejectionTitle')}: {application.rejectionReason}</Alert>
        ) : null}
        {application.revocationReason ? (
          <Alert tone="error">{t('revocationTitle')}: {application.revocationReason}</Alert>
        ) : null}

        {/* Service-Specific Documents & In-Application Replacement */}
        {docs.length ? (
          <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <FileText aria-hidden="true" className={cn('size-4', tokens.textBrand)} strokeWidth={1.75} />
                <span className={tokens.text}>{t('documentsTitle')}</span>
              </h2>
              {totalMandatory > 0 ? (
                <span className={cn('text-xs font-medium', tokens.textSecondary)}>
                  {t('docsSummary', { approved: acceptedCount, total: totalMandatory })}
                </span>
              ) : null}
            </div>

            <ul className={cn('mt-4 divide-y', tokens.divideLine)}>
              {docs.map((doc) => {
                const canReplace = application.canReplaceDocuments && !['approved','accepted'].includes(doc.rawStatus || doc.state);
                return (
                  <li key={doc.key} className="space-y-2 py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn('text-sm font-semibold', tokens.text)}>
                            {pickLocalized(doc.nameAr, doc.nameEn, locale)}
                          </span>
                          <StatusBadge tone="neutral" dot={false}>
                            {doc.required ? tc('mandatoryBadge') : tc('optionalBadge')}
                          </StatusBadge>
                          {doc.documentId ? (
                            <span className={cn('rounded border px-1.5 py-0.5 font-mono text-[11px]', tokens.border, tokens.textSecondary)}>
                              {t('versionLabel', { version: doc.version || 1 })}
                            </span>
                          ) : null}
                        </div>
                        {doc.fileName ? (
                          <p className={cn('truncate text-xs', tokens.textSecondary)}>
                            {doc.fileName}
                            {doc.uploadedAt
                              ? ` · ${formatDate(doc.uploadedAt, locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
                              : ''}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={DOC_TONE[doc.state] ?? 'neutral'}>
                          {tc(`documentState.${doc.state}`)}
                        </StatusBadge>
                        {doc.userDocumentId ? <a href={providerApi.documentUrl(doc.userDocumentId)} target="_blank" rel="noreferrer" className={tokens.quietLink}>{tw('download')}</a> : null}
                      </div>
                    </div>

                    {canReplace && <ServiceDocumentUpload doc={doc} busy={replaceDoc.isPending} onUpload={async values=>{try{await replaceDoc.mutateAsync({applicationId:application.id,requirementKey:doc.key,...values});toast.success(t('replacementSuccess'));}catch(error){toast.error(providerErrorMessage(error,te));throw error;}}}/>}
                    {doc.rejectionReason ? (
                      <Alert tone="error" className="text-xs">
                        <strong>{t('rejectionReasonLabel')}: </strong>
                        {doc.rejectionReason}
                      </Alert>
                    ) : null}

                    {doc.history?.length > 1 ? (
                      <div className={cn('rounded-xl p-3 text-xs', tokens.surfaceAlt)}>
                        <p className={cn('mb-1 font-semibold', tokens.text)}>{t('versionHistoryTitle')}</p>
                        <ul className={cn('space-y-1', tokens.textSecondary)}>
                          {doc.history.map((ver) => (
                            <li key={ver.id} className="flex flex-wrap items-center justify-between gap-2">
                              <span className="truncate">
                                v{ver.version || 1} · {ver.fileName}
                                {ver.rejectionReason ? ` — ${ver.rejectionReason}` : ''}
                              </span>
                              <span>{tc(`documentState.${ver.status}`)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {/* Practical Assessment Section */}
        {application.practicalExams?.length ? (
          <div className="flex flex-col gap-4">
            <h2 className={cn('text-lg font-semibold', tokens.text)}>{t('assessmentTitle')}</h2>
            {application.practicalExams.map((exam) => (
              <PracticalExamPanel key={exam.id} exam={exam} />
            ))}
          </div>
        ) : null}

        {/* Activity / Review History Timeline */}
        {application.history?.length ? (
          <section className={cn('rounded-2xl border p-5', tokens.surface, tokens.border)}>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <History aria-hidden="true" className={cn('size-4', tokens.textBrand)} strokeWidth={1.75} />
              <span className={tokens.text}>{t('historyTitle')}</span>
            </h2>
            <ol className={cn('mt-4 flex flex-col gap-4 border-s ps-4', tokens.border)}>
              {application.history.map((entry, index) => (
                <li key={index} className="relative">
                  <span aria-hidden="true" className={cn('absolute -start-[21px] top-1.5 size-2.5 rounded-full', tokens.dotBrand)} />
                  <p className={cn('text-sm font-medium', tokens.text)}>{t(`status.${entry.status}`)}</p>
                  {entry.at ? (
                    <p className={cn('text-xs', tokens.textSecondary)}>
                      {formatDate(entry.at, locale, { day: 'numeric', month: 'long', year: 'numeric' })}
                    </p>
                  ) : null}
                  {entry.note ? <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{entry.note}</p> : null}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </>
  );
}
