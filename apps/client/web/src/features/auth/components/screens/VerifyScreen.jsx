'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, inkLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { AUTH_ROUTES, RESEND_SECONDS } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useCountdownTo } from '../../hooks/useCountdown';
import { useRequestOtp, useVerifyEmail } from '../../hooks/useAuthMutations';
import { useFinishAuth } from '../../hooks/useFinishAuth';
import { errorToMessage } from '../../utils/error-message';
import { formatSeconds, nextResendAt } from '../../utils/format-time';
import { accentTags } from '../accent';
import { AuthStep } from '../AuthStep';
import { FeaturedIcon } from '../FeaturedIcon';
import { OtpInput } from '../OtpInput';
import { StepSkeleton } from '../StepSkeleton';

const verifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'validation.otpInvalid'),
});

export function VerifyScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const requestOtp = useRequestOtp();
  const verifyEmail = useVerifyEmail();
  const finishAuth = useFinishAuth();
  const [formError, setFormError] = useState(null);
  const secondsLeft = useCountdownTo(flow.verifyResendAvailableAt);
  const { ready, verifyEmail: email, verifyNeedsSend, go, update } = flow;

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(verifySchema),
    defaultValues: { code: '' },
    mode: 'onBlur',
  });

  useEffect(() => {
    if (ready && !email) go(AUTH_ROUTES.login, { replace: true });
  }, [ready, email, go]);

  useEffect(() => {
    if (!ready || !email || !verifyNeedsSend) return undefined;
    let cancelled = false;
    requestOtp
      .mutateAsync({ email })
      .then(() => {
        if (cancelled) return;
        update({ verifyNeedsSend: false, verifyResendAvailableAt: nextResendAt(RESEND_SECONDS) });
      })
      .catch((error) => {
        if (cancelled) return;
        update({
          verifyNeedsSend: false,
          verifyResendAvailableAt:
            error?.status === 429 ? nextResendAt(error.retryAfter || RESEND_SECONDS) : null,
        });
        if (error?.status !== 429) {
          setFormError(errorToMessage(error, t));
        }
      });
    return () => {
      cancelled = true;
    };
    // Request once when arriving from an unverified login.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, email, verifyNeedsSend]);

  if (!ready || !email) return <StepSkeleton />;

  async function onSubmit(values) {
    setFormError(null);
    try {
      await verifyEmail.mutateAsync({ email, code: values.code });
      flow.update({ verifyEmail: null, verifyResendAvailableAt: null, verifyNeedsSend: false });
      toast.success(t('verify.done'));
      await finishAuth();
    } catch (error) {
      setValue('code', '');
      setFormError(errorToMessage(error, t, { fallback: 'errors.otpInvalid' }));
    }
  }

  async function resend() {
    setFormError(null);
    try {
      await requestOtp.mutateAsync({ email });
      flow.update({ verifyResendAvailableAt: nextResendAt(RESEND_SECONDS) });
      toast(t('verify.resent'));
    } catch (error) {
      setFormError(errorToMessage(error, t));
    }
  }

  return (
    <AuthStep
      lead={<FeaturedIcon icon={MailCheck} />}
      title={t.rich('verify.title', accentTags)}
      subtitle={t('verify.subtitle', { email })}
      backHref={AUTH_ROUTES.login}
    >
      <form noValidate method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          id="verifyOtp"
          label={t('verify.codeLabel')}
          error={errors.code ? t(errors.code.message) : null}
        >
          {(a11y) => (
            <Controller
              control={control}
              name="code"
              render={({ field }) => (
                <OtpInput
                  id={a11y.id}
                  value={field.value}
                  onChange={field.onChange}
                  onComplete={() => handleSubmit(onSubmit)()}
                  disabled={isSubmitting}
                  invalid={Boolean(errors.code)}
                  label={t('verify.codeLabel')}
                  describedBy={a11y['aria-describedby']}
                />
              )}
            />
          )}
        </Field>

        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <Button type="submit" variant="ink" loading={isSubmitting}>
          {isSubmitting ? t('verify.verifying') : t('verify.submit')}
        </Button>
      </form>

      <p className={cn('mt-6 text-center text-sm leading-5', tokens.textSecondary)}>
        {t('verify.noCode')}{' '}
        {secondsLeft === null ? null : secondsLeft > 0 ? (
          <span className={cn('tabular-nums', tokens.textMuted)}>
            {t('verify.resendIn', { time: formatSeconds(secondsLeft) })}
          </span>
        ) : (
          <button type="button" className={inkLink} onClick={resend} disabled={requestOtp.isPending}>
            {t('verify.resend')}
          </button>
        )}
      </p>
    </AuthStep>
  );
}
