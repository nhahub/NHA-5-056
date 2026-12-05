'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Shield, ChevronRight } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { usePatientProfile } from '../hooks/usePatientProfile';
import { usePatientVerification } from '../hooks/usePatientVerification';
import { PatientProfileForm } from '../components/PatientProfileForm';
import { ProfileCompleteness } from '../components/ProfileCompleteness';

/**
 * Main Patient Profile Page
 * Combines profile editing and profile completeness
 * Links to dedicated verification page
 */
export function PatientProfilePage() {
  const t = useTranslations('patient.profile');
  const router = useRouter();
  const [alertMessage, setAlertMessage] = useState(null);
  const [alertTone, setAlertTone] = useState('info');

  // Profile data and mutations
  const {
    profile,
    completeness,
    identityStatus,
    bookingEligible,
    isPending: isLoadingProfile,
    isUpdating,
    updateProfile,
  } = usePatientProfile();

  // Error handler
  const handleError = (message, tone = 'error') => {
    setAlertMessage(message);
    setAlertTone(tone);
    setTimeout(() => setAlertMessage(null), 5000);
  };

  // Handle profile update
  const handleUpdateProfile = async (data) => {
    try {
      updateProfile(data, {
        onSuccess: () => {
          setAlertMessage(t('messages.profileUpdated'));
          setAlertTone('success');
          setTimeout(() => setAlertMessage(null), 3000);
        },
        onError: (error) => {
          handleError(error.message || t('messages.updateError'), 'error');
        },
      });
    } catch (error) {
      handleError(error.message || t('messages.updateError'), 'error');
    }
  };

  // Loading state
  if (isLoadingProfile) {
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
      {alertMessage && <Alert tone={alertTone} className="mb-4">{alertMessage}</Alert>}

      {/* Profile Completeness */}
      <section className="mb-6">
        <ProfileCompleteness completeness={completeness} identityStatus={identityStatus} />
      </section>

      {/* Identity Verification Card - Link to Verification Page */}
      <section className="mb-6">
        <button
          onClick={() => router.push(PATIENT_ROUTES.verification)}
          className={cn(
            'w-full rounded-2xl border p-5 text-left transition-all hover:border-brand hover:shadow-sm',
            'focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2',
          )}
          style={{ backgroundColor: `hsl(var(--surface))` }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-4">
              <div className={cn(
                'flex size-12 items-center justify-center rounded-full',
                identityStatus === 'verified' ? 'bg-green-100' :
                identityStatus === 'pending' ? 'bg-amber-100' :
                identityStatus === 'rejected' ? 'bg-red-100' :
                'bg-brand/10'
              )}>
                <Shield className={cn(
                  'size-6',
                  identityStatus === 'verified' ? 'text-green-600' :
                  identityStatus === 'pending' ? 'text-amber-600' :
                  identityStatus === 'rejected' ? 'text-red-600' :
                  'text-brand'
                )} />
              </div>
              <div className="flex-1">
                <h3 className={cn('text-base font-semibold', tokens.text)}>
                  {t('verificationCard.title')}
                </h3>
                <p className={cn('text-sm mt-1', tokens.textSecondary)}>
                  {identityStatus === 'verified' && t('verificationCard.verified')}
                  {identityStatus === 'pending' && t('verificationCard.pending')}
                  {identityStatus === 'rejected' && t('verificationCard.rejected')}
                  {identityStatus === 'none' && t('verificationCard.notStarted')}
                </p>
              </div>
            </div>
            <ChevronRight className={cn('size-5', tokens.textMuted)} />
          </div>
        </button>
      </section>

      {/* Booking Eligibility Banner */}
      {!bookingEligible && (
        <Alert tone="warning" className="mb-6">
          {t('messages.notEligible')}
        </Alert>
      )}

      {/* Profile Information Form */}
      <section className="mb-6 rounded-2xl border p-4 sm:p-5" style={{ backgroundColor: `hsl(var(--surface))` }}>
        <h2 className={cn('mb-4 text-lg font-semibold', tokens.text)}>
          {t('sections.personalInfo')}
        </h2>
        {profile && (
          <PatientProfileForm
            profile={profile}
            identityStatus={identityStatus}
            isUpdating={isUpdating}
            onUpdateProfile={handleUpdateProfile}
            onError={handleError}
          />
        )}
      </section>

      {/* Booking Eligibility Status */}
      {bookingEligible && (
        <Alert tone="success">
          {t('messages.eligibleToBook')}
        </Alert>
      )}
    </main>
  );
}
