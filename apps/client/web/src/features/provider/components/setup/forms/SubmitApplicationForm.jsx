'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, CircleDashed, LockKeyhole } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { inkLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { setupStepRoute } from '../../../constants/routes';
import { useSubmitApplication } from '../../../hooks/useApplication';
import { apiFieldErrors, providerErrorMessage } from '../../../lib/error-message';
import { applicationSchema } from '../../../schemas/application-schema';
import { StepActions } from '../StepActions';

const FORM_ID = 'provider-submit-form';

/** Step 5: license number + expiry, a final check, and send for review (POST /provider-applications/submit). */
export function SubmitApplicationForm({ progress, previous, onSubmitted, backHref }) {
  const t = useTranslations('provider.submitForm');
  const ts = useTranslations('provider.setup.steps');
  const tp = useTranslations('provider');
  const submit = useSubmitApplication();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      licenseNumber: previous?.licenseNumber === 'DRAFT_PENDING' ? '' : previous?.licenseNumber ?? '',
      licenseExpiry: previous?.licenseExpiry ? String(previous.licenseExpiry).slice(0, 10) : '',
      confirm: false,
    },
    mode: 'onTouched',
  });
  const fieldError = (key) => (errors[key]?.message ? tp(errors[key].message) : null);
  const pendingSteps = progress.steps.filter((step) => step.key !== 'submit' && step.status !== 'done');

  async function onSubmit(values) {
    setFormError(null);
    try {
      await submit.mutateAsync({ licenseNumber: values.licenseNumber.trim(), licenseExpiry: values.licenseExpiry });
      toast.success(t('sent'));
      onSubmitted?.();
    } catch (error) {
      apiFieldErrors(error).forEach(({ field }) => setError(field, { message: 'validation.server' }));
      setFormError(providerErrorMessage(error, tp));
    }
  }

  return (
    <>
      <section aria-labelledby="checklist-title" className={cn('mb-6 rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}>
        <h2 id="checklist-title" className={cn('text-sm leading-5 font-semibold', tokens.text)}>
          {t('checklist')}
        </h2>
        <ul className="mt-3 flex flex-col gap-2.5">
          {progress.steps
            .filter((step) => step.key !== 'submit')
            .map((step) => {
              const done = step.status === 'done';
              return (
                <li key={step.key} className="flex items-center gap-2.5 text-sm">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-full',
                      done ? cn(tokens.fillBrand, tokens.textOnBrand) : tokens.textMuted,
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : <CircleDashed className="size-5" strokeWidth={1.75} />}
                  </span>
                  <span className={cn('flex-1', done ? tokens.text : tokens.textSecondary)}>{ts(`${step.key}.title`)}</span>
                  {done ? (
                    <span className="sr-only">{ts('status.done')}</span>
                  ) : (
                    <Link href={setupStepRoute(step.key)} className={cn(inkLink, 'text-sm')}>
                      {t('finish')}
                      <span className="sr-only"> — {ts(`${step.key}.title`)}</span>
                    </Link>
                  )}
                </li>
              );
            })}
        </ul>
      </section>

      <form id={FORM_ID} noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        {pendingSteps.length ? <Alert tone="warning">{t('incomplete')}</Alert> : null}

        <Field id="licenseNumber" label={t('licenseNumber')} hint={t('licenseHint')} error={fieldError('licenseNumber')}>
          {(a11y) => (
            <Input {...a11y} dir="ltr" autoComplete="off" invalid={Boolean(errors.licenseNumber)} {...register('licenseNumber')} />
          )}
        </Field>

        <Field id="licenseExpiry" label={t('licenseExpiry')} error={fieldError('licenseExpiry')} className="max-w-60">
          {(a11y) => <Input {...a11y} type="date" dir="ltr" invalid={Boolean(errors.licenseExpiry)} {...register('licenseExpiry')} />}
        </Field>

        <p className={cn('flex items-start gap-2 text-xs leading-[18px]', tokens.textMuted)}>
          <LockKeyhole aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={1.75} />
          {t('licensePrivacy')}
        </p>

        <div>
          <label
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm leading-5',
              tokens.choiceChecked,
              tokens.choiceFocus,
              errors.confirm ? tokens.borderError : tokens.border,
              tokens.text,
            )}
          >
            <input
              type="checkbox"
              className={cn('mt-0.5 size-4 shrink-0', tokens.controlAccent)}
              aria-invalid={errors.confirm ? true : undefined}
              aria-describedby={errors.confirm ? 'confirm-error' : undefined}
              {...register('confirm')}
            />
            {t('confirm')}
          </label>
          {errors.confirm ? (
            <p id="confirm-error" className={cn('mt-1.5 text-sm', tokens.textError)}>
              {fieldError('confirm')}
            </p>
          ) : null}
        </div>
      </form>

      <StepActions
        formId={FORM_ID}
        backHref={backHref}
        pending={isSubmitting}
        disabled={pendingSteps.length > 0}
        submitLabel={t('submit')}
      />
    </>
  );
}
