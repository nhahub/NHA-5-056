'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle, Upload, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { FormField } from '@/components/forms/FormField';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import {
  submitIdentityVerificationSchema,
  VERIFICATION_STATUS_LABELS,
  VERIFICATION_STATUS_DESCRIPTIONS,
} from '../schemas/patient-profile-schemas';

/**
 * Patient Identity Verification Panel
 * Submit ID document + selfie, track verification status and history
 */
export function PatientIdentityVerificationPanel({
  currentStatus,
  submissions,
  isSubmitting,
  onSubmitVerification,
  onError,
}) {
  const t = useTranslations('patient.verification');
  const [showForm, setShowForm] = useState(currentStatus === 'none' || currentStatus === 'rejected');

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(submitIdentityVerificationSchema),
    defaultValues: {
      idDocumentUrl: '',
      selfieUrl: '',
    },
  });

  const handleFormSubmit = async (data) => {
    try {
      onSubmitVerification(data);
      reset();
      setShowForm(false);
    } catch (error) {
      onError(error.message);
    }
  };

  const latestSubmission = submissions?.[0] || null;

  return (
    <div className="rounded-2xl border p-4 sm:p-5" style={{ backgroundColor: `hsl(var(--surface))` }}>
      <h3 className={cn('text-lg font-semibold mb-4', tokens.text)}>
        {t('title')}
      </h3>

      {/* Status Badge & Description */}
      <div className="mb-4 p-3 rounded-lg" style={{ backgroundColor: `hsl(var(--surface-alt))` }}>
        <div className="flex items-center gap-2 mb-2">
          {currentStatus === 'verified' && (
            <>
              <CheckCircle className="size-5 text-green-600" />
              <span className={cn('font-semibold text-green-600')}>
                {VERIFICATION_STATUS_LABELS[currentStatus]}
              </span>
            </>
          )}
          {currentStatus === 'pending' && (
            <>
              <AlertCircle className="size-5 text-amber-600" />
              <span className={cn('font-semibold text-amber-600')}>
                {VERIFICATION_STATUS_LABELS[currentStatus]}
              </span>
            </>
          )}
          {currentStatus === 'rejected' && (
            <>
              <AlertCircle className="size-5 text-red-600" />
              <span className={cn('font-semibold text-red-600')}>
                {VERIFICATION_STATUS_LABELS[currentStatus]}
              </span>
            </>
          )}
          {currentStatus === 'none' && (
            <span className={cn('font-semibold', tokens.textMuted)}>
              {VERIFICATION_STATUS_LABELS[currentStatus]}
            </span>
          )}
        </div>
        <p className={cn('text-sm', tokens.textSecondary)}>
          {VERIFICATION_STATUS_DESCRIPTIONS[currentStatus]}
        </p>
      </div>

      {/* Rejection Reason (if rejected) */}
      {currentStatus === 'rejected' && latestSubmission?.rejectionReason && (
        <Alert tone="error" className="mb-4">
          <strong>{t('rejectionReason')}:</strong> {latestSubmission.rejectionReason}
        </Alert>
      )}

      {/* Submission Form */}
      {showForm && currentStatus !== 'verified' && (
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4 mb-4">
          <Alert tone="info">
            {t('submissionInfo')}
          </Alert>

          {/* ID Document URL */}
          <FormField
            label={t('fields.idDocumentUrl')}
            error={errors.idDocumentUrl?.message}
            required
            hint={t('hints.idDocumentUrl')}
          >
            <Input
              {...register('idDocumentUrl')}
              type="url"
              placeholder="https://..."
            />
          </FormField>

          {/* Selfie URL */}
          <FormField
            label={t('fields.selfieUrl')}
            error={errors.selfieUrl?.message}
            required
            hint={t('hints.selfieUrl')}
          >
            <Input
              {...register('selfieUrl')}
              type="url"
              placeholder="https://..."
            />
          </FormField>

          {/* Submit Button */}
          <div className="flex gap-2 pt-2">
            <Button
              type="submit"
              disabled={!isDirty || isSubmitting}
              loading={isSubmitting}
            >
              {t('actions.submit')}
            </Button>
            {isDirty && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => reset()}
                disabled={isSubmitting}
              >
                {t('actions.cancel')}
              </Button>
            )}
          </div>
        </form>
      )}

      {/* Show Form Button */}
      {!showForm && currentStatus !== 'verified' && (
        <div className="mb-4">
          <Button
            variant="secondary"
            onClick={() => setShowForm(true)}
          >
            {currentStatus === 'rejected' ? t('actions.resubmit') : t('actions.submit')}
          </Button>
        </div>
      )}

      {/* Submission History */}
      {submissions && submissions.length > 0 && (
        <div className="mt-4 pt-4 border-t" style={{ borderColor: 'hsl(var(--border))' }}>
          <h4 className={cn('text-sm font-semibold mb-3', tokens.text)}>
            {t('history.title')}
          </h4>
          <div className="space-y-2">
            {submissions.map((submission, idx) => (
              <div
                key={submission.id}
                className="p-3 rounded-lg flex items-start justify-between"
                style={{ backgroundColor: `hsl(var(--surface-alt))` }}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {submission.status === 'verified' && (
                      <CheckCircle className="size-4 text-green-600" />
                    )}
                    {submission.status === 'pending' && (
                      <AlertCircle className="size-4 text-amber-600" />
                    )}
                    {submission.status === 'rejected' && (
                      <AlertCircle className="size-4 text-red-600" />
                    )}
                    <span className={cn('text-sm font-semibold')}>
                      {t(`history.status.${submission.status}`)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs" style={{ color: `hsl(var(--text-muted))` }}>
                    <Calendar className="size-3" />
                    {submission.submittedAt?.toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </div>
                </div>
                {idx === 0 && (
                  <span className={cn('text-xs font-semibold', tokens.textBrand)}>
                    {t('history.latest')}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
