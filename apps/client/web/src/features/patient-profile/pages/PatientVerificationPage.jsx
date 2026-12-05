'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { CheckCircle, AlertCircle, Clock, XCircle, ArrowLeft } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { usePatientProfile } from '../hooks/usePatientProfile';
import { usePatientVerification } from '../hooks/usePatientVerification';
import { IdentityVerificationForm } from '../components/IdentityVerificationForm';

/**
 * Patient Identity Verification Page
 * Dedicated page for identity verification submission and tracking
 * Route: /[locale]/patient/verification
 */
export function PatientVerificationPage() {
  const locale = useLocale();
  const t = useTranslations('patient.verification');
  const tProfile = useTranslations('patient.profile');
  const router = useRouter();
  
  const [showForm, setShowForm] = useState(false);
  const [alertMessage, setAlertMessage] = useState(null);
  const [alertTone, setAlertTone] = useState('info');

  // Profile data
  const {
    profile,
    identityStatus,
    isPending: isLoadingProfile,
    refetch: refetchProfile,
  } = usePatientProfile();

  // Verification data
  const {
    currentStatus,
    submissions,
    isPending: isLoadingVerifications,
    isSubmitting,
    submitVerification,
    refetch: refetchVerifications,
  } = usePatientVerification({ page: 1, limit: 10 });

  // Handle verification submission
  const handleSubmitVerification = async (data) => {
    // Check profile completeness
    if (!profile?.fullName || !profile?.dateOfBirth) {
      setAlertMessage(tProfile('messages.profileIncomplete'));
      setAlertTone('error');
      setTimeout(() => setAlertMessage(null), 5000);
      return;
    }

    try {
      submitVerification(data, {
        onSuccess: () => {
          setAlertMessage(tProfile('messages.verificationSubmitted'));
          setAlertTone('success');
          setShowForm(false);
          setTimeout(() => setAlertMessage(null), 3000);
          refetchProfile();
          refetchVerifications();
        },
        onError: (error) => {
          setAlertMessage(error.message || tProfile('messages.verificationError'));
          setAlertTone('error');
          setTimeout(() => setAlertMessage(null), 5000);
        },
      });
    } catch (error) {
      setAlertMessage(error.message || tProfile('messages.verificationError'));
      setAlertTone('error');
      setTimeout(() => setAlertMessage(null), 5000);
    }
  };

  const latestSubmission = submissions?.[0] || null;
  const canSubmit = currentStatus === 'none' || currentStatus === 'rejected';

  // Loading state
  if (isLoadingProfile || isLoadingVerifications) {
    return (
      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 py-8 sm:px-6">
        <div className="space-y-4">
          <div className="h-32 animate-pulse rounded-2xl" style={{ backgroundColor: `hsl(var(--surface-alt))` }} />
          <div className="h-96 animate-pulse rounded-2xl" style={{ backgroundColor: `hsl(var(--surface-alt))` }} />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-[720px] flex-1 px-4 py-8 sm:px-6">
      {/* Back Button */}
      <Button
        variant="ghost"
        onClick={() => router.push(PATIENT_ROUTES.profile)}
        className="mb-4 -ms-2"
      >
        <ArrowLeft className="size-4 me-2 rtl:rotate-180" />
        {tProfile('actions.backToProfile')}
      </Button>

      {/* Page Header */}
      <header className="mb-8">
        <h1 className={cn('text-[28px] leading-9 font-semibold sm:text-[34px] sm:leading-10', tokens.text)}>
          {t('title')}
        </h1>
        <p className={cn('mt-2 text-base leading-7', tokens.textSecondary)}>
          {t('subtitle')}
        </p>
      </header>

      {/* Alert Messages */}
      {alertMessage && (
        <Alert tone={alertTone} className="mb-6">
          {alertMessage}
        </Alert>
      )}

      {/* Current Status Overview */}
      <section className="mb-6 rounded-2xl border p-6" style={{ backgroundColor: `hsl(var(--surface))` }}>
        <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
          {t('currentStatus.title')}
        </h2>

        {/* Status Display */}
        <div className="flex items-start gap-4 p-4 rounded-xl" style={{ backgroundColor: `hsl(var(--surface-alt))` }}>
          <div className="shrink-0">
            {currentStatus === 'verified' && (
              <div className="rounded-full bg-green-100 p-3">
                <CheckCircle className="size-6 text-green-600" />
              </div>
            )}
            {currentStatus === 'pending' && (
              <div className="rounded-full bg-amber-100 p-3">
                <Clock className="size-6 text-amber-600" />
              </div>
            )}
            {currentStatus === 'rejected' && (
              <div className="rounded-full bg-red-100 p-3">
                <XCircle className="size-6 text-red-600" />
              </div>
            )}
            {currentStatus === 'none' && (
              <div className="rounded-full bg-gray-100 p-3">
                <AlertCircle className="size-6 text-gray-600" />
              </div>
            )}
          </div>

          <div className="flex-1">
            <h3 className={cn('text-base font-semibold mb-1', tokens.text)}>
              {t(`status.${currentStatus}.title`)}
            </h3>
            <p className={cn('text-sm', tokens.textSecondary)}>
              {t(`status.${currentStatus}.description`)}
            </p>

            {/* Latest Submission Date */}
            {latestSubmission && (
              <p className={cn('text-xs mt-2', tokens.textMuted)}>
                {t('submittedOn')}: {new Date(latestSubmission.submittedAt).toLocaleString(locale, {
                  timeZone: 'Africa/Cairo',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            )}
          </div>
        </div>

        {/* Rejection Reason */}
        {currentStatus === 'rejected' && latestSubmission?.rejectionReason && (
          <Alert tone="error" className="mt-4">
            <strong>{t('rejectionReason')}:</strong> {latestSubmission.rejectionReason}
          </Alert>
        )}

        {/* Action Button */}
        {canSubmit && !showForm && (
          <div className="mt-4">
            <Button
              onClick={() => setShowForm(true)}
              disabled={!profile?.fullName || !profile?.dateOfBirth}
            >
              {currentStatus === 'rejected' ? t('actions.resubmit') : t('actions.startVerification')}
            </Button>
            {(!profile?.fullName || !profile?.dateOfBirth) && (
              <p className={cn('text-xs mt-2', tokens.textMuted)}>
                {tProfile('messages.profileIncomplete')}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Verification Form */}
      {showForm && canSubmit && (
        <section className="mb-6 rounded-2xl border p-6" style={{ backgroundColor: `hsl(var(--surface))` }}>
          <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
            {currentStatus === 'rejected' ? t('resubmitVerification') : t('submitVerification')}
          </h2>

          <IdentityVerificationForm
            onSubmit={handleSubmitVerification}
            onCancel={() => setShowForm(false)}
            isSubmitting={isSubmitting}
            currentStatus={currentStatus}
          />
        </section>
      )}

      {/* Requirements Information */}
      {!showForm && currentStatus === 'none' && (
        <section className="mb-6 rounded-2xl border p-6" style={{ backgroundColor: `hsl(var(--surface))` }}>
          <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
            {t('requirements.title')}
          </h2>

          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="shrink-0 mt-0.5">
                <div className="size-6 rounded-full bg-brand/10 flex items-center justify-center">
                  <span className="text-xs font-semibold text-brand">1</span>
                </div>
              </div>
              <div>
                <h3 className={cn('text-sm font-semibold', tokens.text)}>
                  {t('requirements.idDocument')}
                </h3>
                <p className={cn('text-sm mt-1', tokens.textSecondary)}>
                  {t('requirements.idDocumentDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="shrink-0 mt-0.5">
                <div className="size-6 rounded-full bg-brand/10 flex items-center justify-center">
                  <span className="text-xs font-semibold text-brand">2</span>
                </div>
              </div>
              <div>
                <h3 className={cn('text-sm font-semibold', tokens.text)}>
                  {t('requirements.selfie')}
                </h3>
                <p className={cn('text-sm mt-1', tokens.textSecondary)}>
                  {t('requirements.selfieDesc')}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="shrink-0 mt-0.5">
                <div className="size-6 rounded-full bg-brand/10 flex items-center justify-center">
                  <span className="text-xs font-semibold text-brand">3</span>
                </div>
              </div>
              <div>
                <h3 className={cn('text-sm font-semibold', tokens.text)}>
                  {t('requirements.review')}
                </h3>
                <p className={cn('text-sm mt-1', tokens.textSecondary)}>
                  {t('requirements.reviewDesc')}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Submission History */}
      {submissions && submissions.length > 0 && (
        <section className="mb-6 rounded-2xl border p-6" style={{ backgroundColor: `hsl(var(--surface))` }}>
          <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
            {t('history.title')}
          </h2>

          <div className="space-y-3">
            {submissions.map((submission, idx) => (
              <div
                key={submission._id || submission.id || idx}
                className={cn(
                  'p-4 rounded-lg border',
                  idx === 0 ? 'border-brand/20 bg-brand/5' : 'border-transparent',
                )}
                style={{ backgroundColor: idx === 0 ? undefined : 'hsl(var(--surface-alt))' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      {submission.status === 'verified' && (
                        <CheckCircle className="size-4 text-green-600" />
                      )}
                      {submission.status === 'pending' && (
                        <Clock className="size-4 text-amber-600" />
                      )}
                      {submission.status === 'rejected' && (
                        <XCircle className="size-4 text-red-600" />
                      )}
                      <span className={cn('text-sm font-semibold')}>
                        {t(`history.status.${submission.status}`)}
                      </span>
                    </div>

                    <p className={cn('text-xs', tokens.textMuted)}>
                      {new Date(submission.submittedAt).toLocaleString(locale, {
                        timeZone: 'Africa/Cairo',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>

                    {submission.status === 'rejected' && submission.rejectionReason && (
                      <p className={cn('text-xs mt-2 text-red-600')}>
                        {submission.rejectionReason}
                      </p>
                    )}
                  </div>

                  {idx === 0 && (
                    <span className={cn('text-xs font-semibold px-2 py-1 rounded-full bg-brand text-white')}>
                      {t('history.latest')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Help Section */}
      <section className="rounded-2xl border p-6" style={{ backgroundColor: `hsl(var(--surface))` }}>
        <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
          {t('help.title')}
        </h2>

        <div className="space-y-3">
          <details className="group">
            <summary className={cn('cursor-pointer text-sm font-semibold list-none', tokens.text)}>
              {t('help.whyVerify.question')}
            </summary>
            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
              {t('help.whyVerify.answer')}
            </p>
          </details>

          <details className="group">
            <summary className={cn('cursor-pointer text-sm font-semibold list-none', tokens.text)}>
              {t('help.howLong.question')}
            </summary>
            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
              {t('help.howLong.answer')}
            </p>
          </details>

          <details className="group">
            <summary className={cn('cursor-pointer text-sm font-semibold list-none', tokens.text)}>
              {t('help.whatHappens.question')}
            </summary>
            <p className={cn('text-sm mt-2 ps-4', tokens.textSecondary)}>
              {t('help.whatHappens.answer')}
            </p>
          </details>
        </div>
      </section>
    </main>
  );
}
