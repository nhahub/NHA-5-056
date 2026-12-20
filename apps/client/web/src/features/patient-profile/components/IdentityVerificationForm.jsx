'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check, FileText } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { CardReadNotice } from './CardReadNotice';
import { DocumentUploadField } from './DocumentUploadField';
import { SecureSelfieField } from './SecureSelfieField';


function Stepper({ step, t, steps }) {
  return (
    <ol className="flex items-center gap-2" aria-label={t('steps.label')}>
      {steps.map((key, index) => {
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
            {index < steps.length - 1 ? <span aria-hidden="true" className={cn('hidden h-px flex-1 sm:block', done ? tokens.fillBrand : tokens.progressTrack)} /> : null}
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
export function IdentityVerificationForm({ onSubmit, onCancel, isSubmitting = false, currentStatus = 'none', error = null, retake = null, draft = null, captureRequired = false, backRequired = false, aiAvailable = false, profile = null, onUseCardDetails = null, onProfileFilled = null }) {
  const t = useTranslations('patient.verification');
  // The Egyptian ID card is printed in Arabic: a name with no Arabic letters (often the email account's) can't match it
  const nameNotArabic = Boolean(profile?.fullName?.trim()) && !/[\u0600-\u06FF]/.test(profile.fullName);
  const [step, setStep] = useState(0);
  const [idDocument, setIdDocument] = useState(draft?.idDocument || null);
  const [idBackDocument, setIdBackDocument] = useState(draft?.idBackDocument || null);
  const steps = backRequired ? ['idDocument','idBackDocument','selfie','review'] : ['idDocument','selfie','review'];
  const current = steps[step];
  const [selfie, setSelfie] = useState(draft?.selfie || null);
  const [captureActive, setCaptureActive] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [problem, setProblem] = useState(null);
  // The checks stopped the submission at one photo (or at the profile details): go back to that step once, with the
  // refused photo cleared so a new one is taken. `retake` is { step, key } with a new key per refusal.
  const [handledRetake, setHandledRetake] = useState(retake?.key ?? null);
  if (retake && retake.key !== handledRetake) {
    setHandledRetake(retake.key);
    const target = retake.step === 'profile' ? 'idDocument' : retake.step;
    const index = steps.indexOf(target);
    if (index !== -1) setStep(index);
    if (retake.step === 'selfie') setSelfie(null);
    if (retake.step === 'idDocument') setIdDocument(null);
    if (retake.step === 'idBackDocument') setIdBackDocument(null);
  }

  function next() {
    // Only a clear finding of the automatic check holds the step; "unavailable" means staff will look at it.
    if (current === 'idBackDocument' && (!idBackDocument || ['quality','ocr'].some(k => idBackDocument.identityPreflight?.[k] === 'review'))) return setProblem(t('errors.codes.IDENTITY_DOCUMENT_REJECTED'));
    if (current === 'idDocument' && (!idDocument || ['quality','ocr'].some(k => idDocument.identityPreflight?.[k] === 'review'))) return setProblem(t('errors.codes.IDENTITY_DOCUMENT_REJECTED'));
    if (current === 'selfie' && captureActive) return;
    if (current === 'selfie' && !selfie) return setProblem(t('errors.selfieRequired'));
    setProblem(null);
    setStep(step + 1);
  }

  function submit() {
    if (nameNotArabic) return setProblem(t('check.nameNotArabic', { name: profile.fullName.trim() }));
    if (backRequired && !idBackDocument) return setProblem(t('errors.idBackRequired'));
    if (!idDocument || !selfie) return setProblem(t('errors.documentsRequired'));
    setProblem(null);
    onSubmit({ ...(aiAvailable && aiConsent ? { aiConsent: true } : {}), idDocumentId: idDocument.documentId, selfieDocumentId: selfie.documentId, ...(backRequired ? { idBackDocumentId: idBackDocument.documentId } : {}) });
  }

  return (
    <div className="space-y-6">
      <Stepper step={step} t={t} steps={steps} />
      {nameNotArabic ? (
        <Alert tone="warning" action={<Link href="/patient/profile#profile-personal" className={cn('text-sm font-semibold underline-offset-4 hover:underline', tokens.textBrand)}>{t('check.fixName')}</Link>}>
          {t('check.nameNotArabic', { name: profile.fullName.trim() })}
        </Alert>
      ) : null}
      {[idDocument,idBackDocument,selfie].some(doc => doc?.retainedForReview) ? <p className={cn('rounded-xl border p-3 text-sm',tokens.border,tokens.textSecondary)} role="status">{t('steps.retainedEvidence')}</p> : null}

      {current === 'idDocument' ? (
        <DocumentUploadField
          key="id-front"
          label={t('checks.id.title')}
          hint={t('checks.id.description')}
          value={idDocument}
          onChange={(value) => { setIdDocument(value); setProblem(null); if (value?.profileFilled?.length) onProfileFilled?.(value.profileFilled); }}
          documentType="national_id_front"
          acceptedTypes={backRequired ? ['image/jpeg', 'image/png', 'image/webp'] : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']}
          maxSizeMB={5}
        />
      ) : null}
      {current === 'idDocument' ? <CardReadNotice key={idDocument?.documentId} cardRead={idDocument?.cardRead} profile={profile} onUse={onUseCardDetails} /> : null}

      {current === 'idBackDocument' ? (
        <DocumentUploadField key="id-back" label={t('steps.idBackDocument')} hint={t('steps.idBackInfo')} value={idBackDocument} onChange={(value) => { setIdBackDocument(value); setProblem(null); }} documentType="national_id_back" acceptedTypes={['image/jpeg','image/png','image/webp']} maxSizeMB={5} />
      ) : null}
      {current === 'idBackDocument' ? <CardReadNotice key={idBackDocument?.documentId} side="back" cardRead={idBackDocument?.cardRead} profile={profile} /> : null}

      {current === 'selfie' && captureRequired ? (
        <SecureSelfieField value={selfie} onChange={setSelfie} onCaptureActive={setCaptureActive} />
      ) : null}

      {current === 'selfie' && !captureRequired ? (
        <DocumentUploadField
          key="selfie"
          label={t('checks.selfie.title')}
          hint={t('checks.selfie.description')}
          value={selfie}
          onChange={(value) => { setSelfie(value); setProblem(null); }}
          documentType="profile_photo"
          acceptedTypes={['image/jpeg', 'image/png', 'image/webp']}
          maxSizeMB={5}
        />
      ) : null}

      {current === 'review' ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Thumb label={t('checks.id.title')} value={idDocument} />
            {backRequired ? <Thumb label={t('steps.idBackDocument')} value={idBackDocument} /> : null}
            <Thumb label={t('checks.selfie.title')} value={selfie} />
          </div>
          <p className={cn('text-sm', tokens.textSecondary)}>{t('steps.reviewInfo')}</p>
          <p className={cn('text-xs', tokens.textMuted)}>{t('steps.submissionWarning')}</p>
          {aiAvailable ? <label className={cn('flex items-start gap-3 rounded-xl border p-4 text-sm', tokens.border, tokens.surface)}>
            <input type="checkbox" className="mt-1 size-4 shrink-0 accent-teal-600" checked={aiConsent} onChange={event => setAiConsent(event.target.checked)} disabled={isSubmitting} />
            <span><strong className="block">{t('ai.consentTitle')}</strong><span className={tokens.textSecondary}>{t('ai.consentDescription')}</span></span>
          </label> : null}
        </div>
      ) : null}

      {problem || error ? <Alert tone="error">{problem || error}</Alert> : null}

      <div className={cn('flex flex-wrap items-center justify-between gap-3 border-t pt-4', tokens.border)}>
        <Button type="button" variant="ghost" size="md" onClick={step === 0 ? onCancel : () => { setProblem(null); setStep(step - 1); }} disabled={isSubmitting || captureActive}>
          {step === 0 ? t('actions.saveForLater') : t('actions.previous')}
        </Button>
        {step > 0 ? <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting || captureActive}>{t('actions.saveForLater')}</Button> : null}
        {current !== 'review' ? (
          <Button type="button" size="md" onClick={next} disabled={(current === 'idDocument' && !idDocument) || (current === 'idBackDocument' && !idBackDocument) || (current === 'selfie' && (!selfie || captureActive))}>
            {t('actions.next')}
          </Button>
        ) : (
          <Button type="button" size="md" onClick={submit} loading={isSubmitting}>
            {isSubmitting ? t('check.sending') : currentStatus === 'rejected' ? t('actions.resubmitForReview') : t('actions.submit')}
          </Button>
        )}
      </div>
    </div>
  );
}
