'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, BadgeCheck, Camera, CircleAlert, Clock3, IdCard, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { IdentityVerificationForm } from '../components/IdentityVerificationForm';
import { AdvisoryPrivacyCard } from '../components/AdvisoryPrivacyCard';
import { usePatientProfile, useUpdatePersonal } from '../hooks/usePatientProfile';
import { usePatientVerification } from '../hooks/usePatientVerification';
import { submitProblem } from '../lib/check-problems';

const card = cn('rounded-2xl border p-5 sm:p-6', tokens.border, tokens.surface);

const STATUS_LOOK = {
  none: { icon: ShieldCheck, well: tokens.fillBrandSoft, ink: tokens.textBrand },
  pending: { icon: Clock3, well: tokens.fillWarningSoft, ink: tokens.textWarning },
  verified: { icon: BadgeCheck, well: tokens.fillSuccessSoft, ink: tokens.textSuccess },
  rejected: { icon: XCircle, well: tokens.fillErrorSoft, ink: tokens.textError },
};

const SUBMIT_ERRORS = ['ID_BACK_REQUIRED', 'INVALID_ID_BACK', 'DUPLICATE_EVIDENCE', 'EVIDENCE_REUPLOAD_REQUIRED', 'EVIDENCE_ALREADY_SUBMITTED', 'CAMERA_CAPTURE_REQUIRED', 'INVALID_DOCUMENT_IDS', 'VERIFICATION_CHANGED', 'TRANSACTIONS_REQUIRED', 'PENDING_EXISTS', 'ALREADY_VERIFIED', 'PROFILE_INCOMPLETE', 'INVALID_ID_DOCUMENT', 'INVALID_SELFIE', 'INVALID_STORAGE', 'ID_DOCUMENT_NOT_FOUND', 'SELFIE_NOT_FOUND', 'IDENTITY_DOCUMENT_REJECTED'];

function when(value, locale, withTime = false) {
  if (!value) return null;
  return new Date(value).toLocaleString(locale, {
    timeZone: 'Africa/Cairo',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

/**
 * Identity check for a patient: where it stands, what the admin reviews (a photo of the national ID and a selfie,
 * the same two photos and names the admin sees), the form to send them, and every earlier attempt.
 * Route: /[locale]/patient/verification
 */
export function PatientVerificationPage() {
  const locale = useLocale();
  const t = useTranslations('patient.verification');
  const tProfile = useTranslations('patient.profile');
  const [showForm, setShowForm] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [retake, setRetake] = useState(null);

  const { profile, isPending: loadingProfile, refetch: refetchProfile } = usePatientProfile();
  const updatePersonal = useUpdatePersonal();
  const { currentStatus, aiAvailable, captureRequired, backRequired, draft, submissions, isError: verificationError, isPending: loadingSubmissions, isSubmitting, submitVerification, refetch } = usePatientVerification({ page: 1, limit: 10 });

  const status = STATUS_LOOK[currentStatus] ? currentStatus : 'none';
  const latest = submissions?.[0] || null;
  const canSubmit = !verificationError && (status === 'none' || status === 'rejected');
  const hasDraft = Boolean(draft?.idDocument || draft?.idBackDocument || draft?.selfie);
  const profileReady = Boolean(profile?.fullName && profile?.dateOfBirth);
  const look = STATUS_LOOK[status];
  const StatusIcon = look.icon;

  function send(data) {
    setSubmitError(null);
    submitVerification(data, {
      onSuccess: () => {
        toast.success(tProfile('messages.verificationSubmitted'));
        setShowForm(false);
        refetchProfile();
        refetch();
      },
      onError: (failure) => {
        const code = failure?.code;
        // A photo or a detail the checks refused: say what to fix and go back to that step.
        const found = submitProblem(failure, t, locale);
        if (found) {
          setSubmitError(found.text);
          if (found.retake) setRetake({ step: found.retake, key: Date.now() });
          if (found.retake === 'profile') refetchProfile();
          return;
        }
        setSubmitError(SUBMIT_ERRORS.includes(code) ? t(`errors.codes.${code}`) : t('errors.codes.fallback'));
      },
    });
  }

  if (loadingProfile || loadingSubmissions) {
    return (
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-8 sm:px-6" aria-busy="true">
        <div className="space-y-4">
          <div className={cn('h-40 animate-pulse rounded-2xl', tokens.surfaceAlt)} />
          <div className={cn('h-64 animate-pulse rounded-2xl', tokens.surfaceAlt)} />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[760px] flex-1 space-y-6 px-4 py-8 sm:px-6">
      <Link href={PATIENT_ROUTES.profile} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), '-ms-2')}>
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        {tProfile('actions.backToProfile')}
      </Link>

      <header>
        <h1 className={cn('text-[28px] leading-9 font-semibold sm:text-[34px] sm:leading-10', tokens.text)}>{t('title')}</h1>
        <p className={cn('mt-2 text-base leading-7', tokens.textSecondary)}>{t('subtitle')}</p>
      </header>

      {verificationError ? <Alert tone="error">{t('errors.codes.fallback')} <Button variant="ghost" onClick={() => refetch()}>{t('upload.retry')}</Button></Alert> : null}
      {/* where the check stands */}
      <section className={card} aria-labelledby="verification-status">
        <div className="flex items-start gap-4">
          <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', look.well)}>
            <StatusIcon aria-hidden="true" className={cn('size-6', look.ink)} strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="verification-status" className={cn('text-lg font-semibold', tokens.text)}>{t(`status.${status}.title`)}</h2>
            <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t(`status.${status}.description`)}</p>
            {latest ? (
              <p className={cn('mt-2 text-xs', tokens.textMuted)}>
                {t('submittedOn')}: {when(latest.submittedAt || latest.createdAt, locale)}
                {latest.reviewedAt ? ` · ${t('reviewedOn')}: ${when(latest.reviewedAt, locale)}` : ''}
              </p>
            ) : null}
          </div>
        </div>

        {status === 'rejected' && latest?.rejectionReason ? (
          <div className={cn('mt-4 rounded-xl p-4', tokens.fillErrorSoft)}>
            <p className={cn('text-sm font-semibold', tokens.textError)}>{t('rejectionReason')}</p>
            <p dir="auto" className={cn('mt-1 text-sm', tokens.text)}>{latest.rejectionReason}</p>
          </div>
        ) : null}

        {canSubmit && !showForm ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button size="md" onClick={() => { setSubmitError(null); setShowForm(true); }} disabled={!profileReady}>
              {hasDraft ? t('actions.resumeVerification') : status === 'rejected' ? t('actions.resubmit') : t('actions.startVerification')}
            </Button>
            <Link href={PATIENT_ROUTES.dashboard} className={buttonVariants({ variant: 'ghost', size: 'md' })}>{t('actions.skip')}</Link>

            {!profileReady ? (
              <p className={cn('flex items-center gap-1.5 text-sm', tokens.textMuted)}>
                <CircleAlert aria-hidden="true" className="size-4" />
                {tProfile('messages.profileIncomplete')}{' '}
                <Link href={PATIENT_ROUTES.profile} className={tokens.inkLink}>{t('actions.completeProfile')}</Link>
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      {aiAvailable ? <AdvisoryPrivacyCard role="patient" onWithdrawn={()=>{setShowForm(false);refetch();}} /> : null}

      {/* the form */}
      {showForm && canSubmit ? (
        <section className={card} aria-labelledby="verification-form">
          <h2 id="verification-form" className={cn('mb-5 text-lg font-semibold', tokens.text)}>
            {status === 'rejected' ? t('resubmitVerification') : t('submitVerification')}
          </h2>
          <IdentityVerificationForm
            onSubmit={send}
            onCancel={() => { setShowForm(false); refetch(); }}
            draft={draft}
            aiAvailable={aiAvailable}
            captureRequired={captureRequired}
            backRequired={backRequired}
            isSubmitting={isSubmitting}
            currentStatus={status}
            error={submitError}
            retake={retake}
            profile={profile}
            onUseCardDetails={(changes) => updatePersonal.mutateAsync(changes).then(() => refetchProfile())}
            onProfileFilled={(fields) => {
              refetchProfile();
              toast.success(t('check.profileFilled', { fields: fields.map((field) => t(`check.fields.${field}`)).join(locale === 'ar' ? ' و' : ' and ') }));
            }}
          />
        </section>
      ) : null}

      {/* what the admin reviews */}
      {!showForm && status !== 'verified' ? (
        <section className={card} aria-labelledby="verification-checks">
          <h2 id="verification-checks" className={cn('text-lg font-semibold', tokens.text)}>{t('checks.title')}</h2>
          <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('checks.lead')}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { key: 'id', icon: IdCard },
              ...(backRequired ? [{ key: 'idBack', icon: IdCard }] : []),
              { key: 'selfie', icon: Camera },
            ].map(({ key, icon: Icon }) => (
              <li key={key} className={cn('rounded-xl p-4', tokens.surfaceAlt)}>
                <Icon aria-hidden="true" className={cn('size-5', tokens.textBrand)} strokeWidth={1.75} />
                <p className={cn('mt-2 font-semibold', tokens.text)}>{t(`checks.${key}.title`)}</p>
                <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t(`checks.${key}.description`)}</p>
              </li>
            ))}
          </ul>
          <p className={cn('mt-4 text-sm', tokens.textMuted)}>{t('requirements.reviewDesc')}</p>
        </section>
      ) : null}

      {/* every attempt */}
      {submissions?.length ? (
        <section className={card} aria-labelledby="verification-history">
          <h2 id="verification-history" className={cn('mb-4 text-lg font-semibold', tokens.text)}>{t('history.title')}</h2>
          <ol className={cn('divide-y', tokens.divideLine)}>
            {submissions.map((item, index) => {
              const itemLook = STATUS_LOOK[item.status] || STATUS_LOOK.pending;
              const ItemIcon = itemLook.icon;
              return (
                <li key={item._id || item.id || index} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <ItemIcon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', itemLook.ink)} strokeWidth={2} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('text-sm font-semibold', tokens.text)}>{t(`history.status.${item.status}`)}</span>
                      {index === 0 ? <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', tokens.countBadge)}>{t('history.latest')}</span> : null}
                    </div>
                    <p className={cn('text-xs', tokens.textMuted)}>{when(item.submittedAt || item.createdAt, locale, true)}</p>
                    {item.status === 'rejected' && item.rejectionReason ? (
                      <p dir="auto" className={cn('mt-1 text-sm', tokens.textSecondary)}>{item.rejectionReason}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      {/* questions */}
      <section className={card} aria-labelledby="verification-help">
        <h2 id="verification-help" className={cn('mb-2 text-lg font-semibold', tokens.text)}>{t('help.title')}</h2>
        <div className={cn('divide-y', tokens.divideLine)}>
          {['whyVerify', 'howLong', 'whatHappens'].map((key) => (
            <details key={key} className="group py-3">
              <summary className={cn('flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold', tokens.text, tokens.focusRing)}>
                {t(`help.${key}.question`)}
                <span aria-hidden="true" className={cn('text-lg leading-none transition-transform group-open:rotate-45', tokens.textMuted)}>+</span>
              </summary>
              <p className={cn('mt-2 text-sm leading-6', tokens.textSecondary)}>{t(`help.${key}.answer`)}</p>
            </details>
          ))}
        </div>
      </section>

      {status === 'verified' ? (
        <Alert tone="success">{t('verifiedNext')}</Alert>
      ) : null}
    </main>
  );
}
