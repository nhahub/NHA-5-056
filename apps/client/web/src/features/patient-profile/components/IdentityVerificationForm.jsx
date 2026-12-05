'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { CheckCircle, AlertCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { DocumentUploadField } from './DocumentUploadField';

/**
 * Identity Verification Submission Form
 * Step-by-step document upload and submission workflow
 * 
 * Props:
 * - onSubmit: Callback when form is submitted with document data
 * - onCancel: Callback when form is cancelled
 * - isSubmitting: Whether submission is in progress
 * - currentStatus: Current verification status
 */
export function IdentityVerificationForm({
  onSubmit,
  onCancel,
  isSubmitting = false,
  currentStatus = 'none',
}) {
  const t = useTranslations('patient.verification');
  
  const [step, setStep] = useState(1); // 1: ID Document, 2: Selfie, 3: Review
  const [idDocument, setIdDocument] = useState(null);
  const [selfieDocument, setSelfieDocument] = useState(null);
  const [formError, setFormError] = useState(null);

  // Handle ID document upload
  const handleIdDocumentChange = (documentData) => {
    setIdDocument(documentData);
    setFormError(null);
  };

  // Handle selfie upload
  const handleSelfieChange = (documentData) => {
    setSelfieDocument(documentData);
    setFormError(null);
  };

  // Handle form submission
  const handleSubmit = () => {
    if (!idDocument || !selfieDocument) {
      setFormError(t('errors.documentsRequired'));
      return;
    }

    // Submit with document IDs
    onSubmit({
      idDocumentId: idDocument.documentId,
      selfieDocumentId: selfieDocument.documentId,
    });
  };

  // Handle next step
  const handleNext = () => {
    if (step === 1 && !idDocument) {
      setFormError(t('errors.idDocumentRequired'));
      return;
    }
    if (step === 2 && !selfieDocument) {
      setFormError(t('errors.selfieRequired'));
      return;
    }
    setFormError(null);
    setStep(step + 1);
  };

  // Handle previous step
  const handlePrevious = () => {
    setFormError(null);
    setStep(step - 1);
  };

  const isResubmission = currentStatus === 'rejected';

  return (
    <div className="space-y-6">
      {/* Progress Indicator */}
      <div className="flex items-center justify-between">
        {[1, 2, 3].map((stepNumber) => (
          <div key={stepNumber} className="flex items-center flex-1">
            <div
              className={cn(
                'flex size-8 items-center justify-center rounded-full text-sm font-semibold',
                stepNumber === step
                  ? 'bg-brand text-white'
                  : stepNumber < step
                  ? 'bg-green-100 text-green-700'
                  : 'bg-gray-100 text-gray-400',
              )}
            >
              {stepNumber < step ? (
                <CheckCircle className="size-5" />
              ) : (
                stepNumber
              )}
            </div>
            {stepNumber < 3 && (
              <div
                className={cn(
                  'h-1 flex-1 mx-2',
                  stepNumber < step ? 'bg-green-200' : 'bg-gray-200',
                )}
              />
            )}
          </div>
        ))}
      </div>

      {/* Step Labels */}
      <div className="flex items-center justify-between text-xs">
        <span className={cn(step >= 1 ? tokens.text : tokens.textMuted)}>
          {t('steps.idDocument')}
        </span>
        <span className={cn(step >= 2 ? tokens.text : tokens.textMuted)}>
          {t('steps.selfie')}
        </span>
        <span className={cn(step >= 3 ? tokens.text : tokens.textMuted)}>
          {t('steps.review')}
        </span>
      </div>

      {/* Form Content */}
      <div className="mt-6">
        {/* Step 1: ID Document */}
        {step === 1 && (
          <div className="space-y-4">
            <Alert tone="info">
              <Info className="size-4 mr-2" />
              {t('steps.idDocumentInfo')}
            </Alert>

            <DocumentUploadField
              label={t('fields.idDocument')}
              value={idDocument?.storageKey}
              onChange={handleIdDocumentChange}
              documentType="national_id_front"
              acceptedTypes={['image/jpeg', 'image/png', 'image/webp', 'application/pdf']}
              maxSizeMB={5}
              error={formError}
            />
          </div>
        )}

        {/* Step 2: Selfie */}
        {step === 2 && (
          <div className="space-y-4">
            <Alert tone="info">
              <Info className="size-4 mr-2" />
              {t('steps.selfieInfo')}
            </Alert>

            <DocumentUploadField
              label={t('fields.selfie')}
              value={selfieDocument?.storageKey}
              onChange={handleSelfieChange}
              documentType="profile_photo"
              acceptedTypes={['image/jpeg', 'image/png', 'image/webp']}
              maxSizeMB={5}
              error={formError}
            />
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && (
          <div className="space-y-4">
            <Alert tone="info">
              <Info className="size-4 mr-2" />
              {t('steps.reviewInfo')}
            </Alert>

            {/* Summary */}
            <div className="rounded-lg border p-4 space-y-3" style={{ backgroundColor: 'hsl(var(--surface-alt))' }}>
              <div className="flex items-center justify-between">
                <span className={cn('text-sm font-semibold', tokens.text)}>
                  {t('fields.idDocument')}
                </span>
                <div className="flex items-center gap-2">
                  <CheckCircle className="size-4 text-green-600" />
                  <span className={cn('text-sm', tokens.textSecondary)}>
                    {idDocument?.fileName}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className={cn('text-sm font-semibold', tokens.text)}>
                  {t('fields.selfie')}
                </span>
                <div className="flex items-center gap-2">
                  <CheckCircle className="size-4 text-green-600" />
                  <span className={cn('text-sm', tokens.textSecondary)}>
                    {selfieDocument?.fileName}
                  </span>
                </div>
              </div>
            </div>

            {/* Warning */}
            <Alert tone="warning">
              <AlertCircle className="size-4 mr-2" />
              {t('steps.submissionWarning')}
            </Alert>
          </div>
        )}

        {/* Error Message */}
        {formError && (
          <Alert tone="error" className="mt-4">
            <AlertCircle className="size-4 mr-2" />
            {formError}
          </Alert>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex gap-3 pt-4">
        {step > 1 && (
          <Button
            type="button"
            variant="secondary"
            onClick={handlePrevious}
            disabled={isSubmitting}
          >
            {t('actions.previous')}
          </Button>
        )}

        {step < 3 ? (
          <Button
            type="button"
            onClick={handleNext}
            disabled={isSubmitting}
            className="flex-1"
          >
            {t('actions.next')}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || !idDocument || !selfieDocument}
            loading={isSubmitting}
            className="flex-1"
          >
            {isResubmission ? t('actions.resubmit') : t('actions.submit')}
          </Button>
        )}

        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {t('actions.cancel')}
        </Button>
      </div>
    </div>
  );
}
