'use client';

import { useRef, useState } from 'react';
import { AlertCircle, CircleCheck, Clock3, Eye, FileUp } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { providerApi } from '../../api/provider-api';
import { STATUS_TONE } from '../../constants/statuses';
import { useDeleteDocument, useUploadDocument } from '../../hooks/useDocuments';
import { documentExpiryProblem, documentFileError } from '../../lib/registration-documents.mjs';
import { providerErrorMessage } from '../../lib/error-message';
import { formatDate } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';
import { UploadButtons } from './UploadButtons';
import { Sheet } from '../common/Sheet';

const STATUS_ICON = {
  missing: [FileUp, tokens.surfaceAlt, tokens.textSecondary],
  pending_review: [Clock3, tokens.fillInfoSoft, tokens.textInfo],
  approved: [CircleCheck, tokens.fillSuccessSoft, tokens.textSuccess],
  rejected: [AlertCircle, tokens.fillErrorSoft, tokens.textError],
};

/**
 * One document the provider's type asks for, named as the admin named it. Choosing a file sends it right away
 * (documents that need an expiry date ask for the date first); a rejected or expired document offers a new file
 * in place of the old one. Every new file goes to the admin's review.
 */
export function DocumentRow({ requirement, readOnly = false }) {
  const t = useTranslations('provider.documents');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const upload = useUploadDocument();
  const remove = useDeleteDocument();
  const [file, setFile] = useState(null);
  const [replaceId, setReplaceId] = useState(null);
  const [expiry, setExpiry] = useState('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const lock = useRef(false);

  // The name comes from the admin's list for this provider type (the same name the admin reviews under);
  // the app's own wording is only a fallback for a document the API sent without a name.
  const label = (locale === 'ar' ? requirement.labelAr : requirement.label) || requirement.label;
  const typeKey = `types.${requirement.type}`;
  const hasOwnName = label && label !== requirement.type;
  const displayLabel = hasOwnName ? label : t.has(`${typeKey}.label`) ? t(`${typeKey}.label`) : label;
  const hint = requirement.description || (t.has(`${typeKey}.hint`) ? t(`${typeKey}.hint`) : null);

  const files = requirement.documents?.length
    ? requirement.documents
    : requirement.documentId
      ? [{ id: requirement.documentId, status: requirement.status, rejectionReason: requirement.rejectionReason, expiresAt: requirement.expiresAt, canDelete: requirement.canDelete }]
      : [];
  const latest = files[files.length - 1] ?? null;
  const busy = upload.isPending || remove.isPending || progress !== null;
  const formats = requirement.acceptedFormats?.length ? requirement.acceptedFormats : ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
  const maxMb = Math.min(5, requirement.maxSizeMb || 5);
  const accept = formats.map((format) => `.${format}`).join(',');
  const allowCamera = formats.some((format) => format !== 'pdf');
  const expiryProblem = documentExpiryProblem(requirement);
  const [Icon, iconFill, iconText] = STATUS_ICON[requirement.status] ?? STATUS_ICON.missing;

  // The main action of the row: a first file, or a new file in place of a rejected or expired one.
  const needsNewFile = requirement.status === 'rejected' || Boolean(expiryProblem);
  const mainAction = readOnly
    ? null
    : !files.length
      ? { replace: null, label: t('upload') }
      : needsNewFile && !requirement.allowMultiple
        ? { replace: latest?.id ?? null, label: t('reupload') }
        : requirement.allowMultiple
          ? { replace: null, label: t('addAnother') }
          : null;

  function fileError(problem) {
    if (problem === 'expiry') return t('registration.expiryError');
    if (problem === 'fileType') return tp('errors.fileType');
    return tp('errors.tooLarge');
  }

  async function send(nextFile, id, expiresAt) {
    if (lock.current) return;
    const problem = documentFileError(nextFile, requirement, expiresAt);
    if (problem) {
      setError(fileError(problem));
      return;
    }
    lock.current = true;
    setError(null);
    setProgress(0);
    try {
      await upload.mutateAsync({ type: requirement.type, file: nextFile, replaceDocumentId: id, expiresAt: expiresAt || undefined, onProgress: setProgress });
      setFile(null);
      setReplaceId(null);
      setExpiry('');
      toast.success(t('uploadedReview', { name: displayLabel }));
    } catch (e) {
      setError(providerErrorMessage(e, tp));
    } finally {
      setProgress(null);
      lock.current = false;
    }
  }

  // Check the file now; send it at once unless the document needs an expiry date first.
  function choose(next, id = null) {
    setError(null);
    const problem = documentFileError(next, { ...requirement, expiryRequired: false }, '');
    if (problem) {
      setError(fileError(problem));
      return;
    }
    if (requirement.expiryRequired) {
      setFile(next);
      setReplaceId(id);
      setExpiry('');
      return;
    }
    send(next, id, '');
  }

  return (
    <li id={`document-${requirement.type}`} className="py-4 first:pt-3 last:pb-1">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', iconFill, iconText)}>
            <Icon className="size-5" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className={cn('font-semibold', tokens.text)}>{displayLabel}</h3>
              {!requirement.required && <span className={cn('text-sm', tokens.textMuted)}>({t('optional')})</span>}
              <StatusBadge tone={STATUS_TONE.document[requirement.status]}>{t(`status.${requirement.status}`)}</StatusBadge>
            </div>
            {hint && <p className={cn('text-sm', tokens.textSecondary)}>{hint}</p>}
            {/* What to fix comes before the button that fixes it */}
            {requirement.status === 'rejected' && latest?.rejectionReason && (
              <div className="pt-1"><Alert tone="error">{t('rejectedReason', { reason: latest.rejectionReason })}</Alert></div>
            )}
            {expiryProblem && <div className="pt-1"><Alert tone="warning">{t(expiryProblem)}</Alert></div>}
            {!readOnly && (mainAction || needsNewFile) && (
              <p className={cn('text-xs', tokens.textMuted)}>{t('registration.formats', { formats: formats.join(', '), size: maxMb })}</p>
            )}
          </div>
        </div>
        {mainAction && (
          <div className="shrink-0 ps-[52px] sm:ps-0">
            <UploadButtons accept={accept} allowCamera={allowCamera} onFile={(next) => choose(next, mainAction.replace)} disabled={busy} label={displayLabel} text={mainAction.label} primary={!files.length ? requirement.required : needsNewFile} />
          </div>
        )}
      </div>

      <div className="mt-3 space-y-2 ps-[52px] empty:hidden">
        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((doc) => (
              <li key={doc.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-3 py-2', tokens.border)}>
                <span className={cn('min-w-0 flex-1 truncate text-sm', tokens.textSecondary)} dir="auto">{doc.originalFileName || displayLabel}</span>
                {files.length > 1 && <StatusBadge tone={STATUS_TONE.document[doc.status]}>{t(`status.${doc.status}`)}</StatusBadge>}
                {doc.expiresAt && (
                  <span className={cn('text-xs', tokens.textMuted)}>
                    {t('registration.expiresOn', { date: formatDate(doc.expiresAt, locale, { year: 'numeric', month: 'long', day: 'numeric' }) })}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <a className={buttonVariants({ variant: 'ghost', size: 'sm' })} href={providerApi.documentUrl(doc.id)} target="_blank" rel="noopener noreferrer">
                    <Eye className="size-4" aria-hidden="true" />
                    {t('view')}
                    <span className="sr-only"> — {displayLabel}</span>
                  </a>
                  {!readOnly && doc.status === 'pending_review' && (
                    <UploadButtons accept={accept} allowCamera={false} onFile={(next) => choose(next, doc.id)} disabled={busy} replace label={displayLabel} variant="ghost" />
                  )}
                  {!readOnly && requirement.allowMultiple && doc.status === 'rejected' && (
                    <UploadButtons accept={accept} allowCamera={allowCamera} onFile={(next) => choose(next, doc.id)} disabled={busy} replace label={displayLabel} variant="ghost" />
                  )}
                  {!readOnly && doc.canDelete && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setDeleteId(doc.id)}>
                      {t('delete')}
                      <span className="sr-only"> — {displayLabel}</span>
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}

        {file && (
          <div className={cn('space-y-3 rounded-xl border p-3 sm:p-4', tokens.border)}>
            <p className={cn('text-sm', tokens.textSecondary)}>{t('expiryPrompt')}</p>
            <p className={cn('truncate text-sm font-medium', tokens.text)} dir="auto">{file.name}</p>
            <Field id={`expiry-${requirement.type}`} label={t('registration.expiry')} hint={t('registration.expiryRequired')}>
              {(a11y) => <Input {...a11y} type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} disabled={busy} required />}
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button loading={busy} disabled={!expiry} onClick={() => send(file, replaceId, expiry)}>{t('upload')}</Button>
              <Button variant="ghost" disabled={busy} onClick={() => { setFile(null); setReplaceId(null); setExpiry(''); }}>{tp('actions.cancel')}</Button>
            </div>
          </div>
        )}

        {progress !== null && (
          <div className="space-y-1" role="status">
            <div className={cn('h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}>
              <div className={cn('h-full rounded-full transition-[width] duration-200 motion-reduce:transition-none', tokens.progressValue)} style={{ width: `${progress}%` }} />
            </div>
            <p className={cn('text-xs tabular-nums', tokens.textMuted)}>{t('uploadingPercent', { percent: progress })}</p>
          </div>
        )}
        {error && <Alert tone="error">{error}</Alert>}
      </div>

      <Sheet
        open={Boolean(deleteId)}
        onOpenChange={(open) => { if (!open && !busy) setDeleteId(null); }}
        title={t('deleteTitle')}
        description={t('deleteBody', { name: displayLabel })}
        closeLabel={tp('actions.close')}
        footer={
          <>
            <Button variant="secondary" disabled={busy} onClick={() => setDeleteId(null)}>{tp('actions.cancel')}</Button>
            <Button
              loading={remove.isPending}
              onClick={() => remove.mutate(deleteId, {
                onSuccess: () => { setDeleteId(null); toast.success(t('deleted')); },
                onError: (e) => { setError(providerErrorMessage(e, tp)); setDeleteId(null); },
              })}
            >
              {t('delete')}
            </Button>
          </>
        }
      />
    </li>
  );
}
