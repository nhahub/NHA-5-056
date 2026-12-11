'use client';

import { useEffect, useRef, useState } from 'react';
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
import { authApi } from '../../services/auth-api';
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
  const [verified, setVerified] = useState(false);
  const autoSentEmailRef = useRef(null);
  const mountedRef = useRef(true);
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
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (ready && !email && !verified) go(AUTH_ROUTES.login, { replace: true });
  }, [ready, email, verified, go]);

  useEffect(() => {
    if (!ready || !email || !verifyNeedsSend || autoSentEmailRef.current === email) return undefined;
    // Consume the flag synchronously so React StrictMode remounts never issue duplicate OTP requests.
    autoSentEmailRef.current = email;
    update({ verifyNeedsSend: false });
    requestOtp
      .mutateAsync({ email })
      .then(() => {
        update({ verifyResendAvailableAt: nextResendAt(RESEND_SECONDS) });
      })
      .catch((error) => {
        if (error?.code === 'EMAIL_ALREADY_VERIFIED') {
          if (mountedRef.current) go(AUTH_ROUTES.login, { replace: true });
          return;
        }
        update({
          verifyResendAvailableAt:
            error?.status === 429 ? nextResendAt(error.retryAfter || RESEND_SECONDS) : null,
        });
        if (error?.status !== 429 && mountedRef.current) {
          setFormError(errorToMessage(error, t));
        }
      });
    // Request once when arriving from an unverified login.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, email, verifyNeedsSend]);

  if (!ready || (!email && !verified)) return <StepSkeleton />;

  async function onSubmit(values) {
    setFormError(null);
    try {
      await verifyEmail.mutateAsync({ email, code: values.code });
      setVerified(true);
      toast.success(t('verify.done'));
      await finishAuth();
    } catch (error) {
      if (error?.code === 'EMAIL_ALREADY_VERIFIED') {
        setVerified(true);
        update({ verifyEmail: null, verifyResendAvailableAt: null, verifyNeedsSend: false });
        const user = await authApi.getMe({ fresh: true }).catch(() => null);
        if (user) {
          await finishAuth();
        } else {
          go(AUTH_ROUTES.login, { replace: true });
        }
        return;
      }
      setVerified(false);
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
      if (error?.status === 429) {
        flow.update({ verifyResendAvailableAt: nextResendAt(error.retryAfter || RESEND_SECONDS) });
      }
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
