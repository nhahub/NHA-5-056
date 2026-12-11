'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, FileText } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { DocumentUploadField } from './DocumentUploadField';

const STEPS = ['idDocument', 'selfie', 'review'];

function Stepper({ step, t }) {
  return (
    <ol className="flex items-center gap-2" aria-label={t('steps.label')}>
      {STEPS.map((key, index) => {
        const done = index < step;
        const current = index === step;
        return (
          <li key={key} className="flex min-w-0 flex-1 items-center gap-2" aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums',
                done ? cn(tokens.fillBrand, tokens.textOnBrand, 'border-transparent')
                  : current ? cn(tokens.fillBrandSoft, tokens.textBrand, 'border-primary')
                    : cn(tokens.surface, tokens.textMuted, tokens.border),
              )}
            >
              {done ? <Check aria-hidden="true" className="size-4" strokeWidth={2.5} /> : index + 1}
            </span>
            <span className={cn('truncate text-sm font-medium', done || current ? tokens.text : tokens.textMuted)}>{t(`steps.${key}`)}</span>
            {index < STEPS.length - 1 ? <span aria-hidden="true" className={cn('hidden h-px flex-1 sm:block', done ? tokens.fillBrand : tokens.progressTrack)} /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function Thumb({ label, value }) {
  return (
    <figure className={cn('overflow-hidden rounded-xl border', tokens.border)}>
      <div className={cn('flex h-32 items-center justify-center', tokens.surfaceAlt)}>
        {value?.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview of the uploaded photo
          <img src={value.previewUrl} alt="" className="h-full w-full object-contain" />
        ) : (
          <FileText aria-hidden="true" className={cn('size-8', tokens.textMuted)} strokeWidth={1.5} />
        )}
      </div>
      <figcaption className="p-2.5">
        <p className={cn('text-sm font-semibold', tokens.text)}>{label}</p>
        <p className={cn('truncate text-xs', tokens.textMuted)}>{value?.fileName}</p>
      </figcaption>
    </figure>
  );
}

/**
 * The identity check: a photo of the national ID, then a selfie, then a last look before sending. These are the two
 * photos the admin reviews, under the same names.
 */
export function IdentityVerificationForm({ onSubmit, onCancel, isSubmitting = false, currentStatus = 'none', error = null }) {
  const t = useTranslations('patient.verification');
  const [step, setStep] = useState(0);
  const [idDocument, setIdDocument] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [problem, setProblem] = useState(null);

  function next() {
    if (step === 0 && !idDocument) return setProblem(t('errors.idDocumentRequired'));
    if (step === 1 && !selfie) return setProblem(t('errors.selfieRequired'));
    setProblem(null);
    setStep(step + 1);
  }

  function submit() {
    if (!idDocument || !selfie) return setProblem(t('errors.documentsRequired'));
    setProblem(null);
    onSubmit({ idDocumentId: idDocument.documentId, selfieDocumentId: selfie.documentId });
  }

  return (
    <div className="space-y-6">
      <Stepper step={step} t={t} />

      {step === 0 ? (
        <DocumentUploadField
          label={t('checks.id.title')}
          hint={t('checks.id.description')}
          value={idDocument}
          onChange={(value) => { setIdDocument(value); setProblem(null); }}
          documentType="national_id_front"
          acceptedTypes={['image/jpeg', 'image/png', 'image/webp', 'application/pdf']}
          maxSizeMB={5}
        />
      ) : null}

      {step === 1 ? (
        <DocumentUploadField
          label={t('checks.selfie.title')}
          hint={t('checks.selfie.description')}
          value={selfie}
          onChange={(value) => { setSelfie(value); setProblem(null); }}
          documentType="profile_photo"
          acceptedTypes={['image/jpeg', 'image/png', 'image/webp']}
          maxSizeMB={5}
        />
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Thumb label={t('checks.id.title')} value={idDocument} />
            <Thumb label={t('checks.selfie.title')} value={selfie} />
          </div>
          <p className={cn('text-sm', tokens.textSecondary)}>{t('steps.reviewInfo')}</p>
          <p className={cn('text-xs', tokens.textMuted)}>{t('steps.submissionWarning')}</p>
        </div>
      ) : null}

      {problem || error ? <Alert tone="error">{problem || error}</Alert> : null}

      <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t pt-4', tokens.border)}>
        <Button type="button" variant="ghost" size="md" onClick={step === 0 ? onCancel : () => { setProblem(null); setStep(step - 1); }} disabled={isSubmitting}>
          {step === 0 ? t('actions.cancel') : t('actions.previous')}
        </Button>
        {step < 2 ? (
          <Button type="button" size="md" onClick={next} disabled={(step === 0 && !idDocument) || (step === 1 && !selfie)}>
            {t('actions.next')}
          </Button>
        ) : (
          <Button type="button" size="md" onClick={submit} loading={isSubmitting}>
            {currentStatus === 'rejected' ? t('actions.resubmit') : t('actions.submit')}
          </Button>
        )}
      </div>
    </div>
  );
}
