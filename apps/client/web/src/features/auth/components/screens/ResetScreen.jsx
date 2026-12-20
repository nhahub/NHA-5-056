'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LockKeyhole } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, inkLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { AUTH_ROUTES, RESEND_SECONDS } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useForgotPassword, useResetPassword, useVerifyPasswordReset } from '../../hooks/useAuthMutations';
import { useCountdownTo } from '../../hooks/useCountdown';
import { resetPasswordSchema } from '../../schemas/auth-schemas';
import { errorToMessage } from '../../utils/error-message';
import { formatSeconds, nextResendAt } from '../../utils/format-time';
import { accentTags } from '../accent';
import { AuthStep } from '../AuthStep';
import { FeaturedIcon } from '../FeaturedIcon';
import { OtpInput } from '../OtpInput';
import { PasswordChecklist } from '../PasswordChecklist';
import { PasswordField } from '../PasswordField';
import { StepSkeleton } from '../StepSkeleton';

export function ResetScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const forgotPassword = useForgotPassword();
  const verifyReset = useVerifyPasswordReset();
  const resetPassword = useResetPassword();
  const [formError, setFormError] = useState(null);
  const secondsLeft = useCountdownTo(flow.resendAvailableAt);
  const { ready, resetEmail, go } = flow;

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', newPassword: '', confirmPassword: '' },
    mode: 'onBlur',
  });
  const newPassword = useWatch({ control, name: 'newPassword' });

  useEffect(() => {
    if (ready && !resetEmail) go(AUTH_ROUTES.forgot, { replace: true });
  }, [ready, resetEmail, go]);

  if (!ready || !resetEmail) return <StepSkeleton />;

  async function onSubmit(values) {
    setFormError(null);
    try {
      const { resetToken } = await verifyReset.mutateAsync({
        email: resetEmail,
        code: values.code,
      });
      await resetPassword.mutateAsync({
        resetToken,
        newPassword: values.newPassword,
      });
      flow.update({ resetEmail: null, resendAvailableAt: null });
      toast.success(t('reset.done'));
      flow.go(AUTH_ROUTES.login, { replace: true });
    } catch (error) {
      setFormError(errorToMessage(error, t, { fallback: 'errors.otpInvalid' }));
    }
  }

  async function resend() {
    setFormError(null);
    try {
      await forgotPassword.mutateAsync({ email: resetEmail });
      flow.update({ resendAvailableAt: nextResendAt(RESEND_SECONDS) });
      toast(t('reset.resent'));
    } catch (error) {
      setFormError(errorToMessage(error, t));
    }
  }

  return (
    <AuthStep
      lead={<FeaturedIcon icon={LockKeyhole} />}
      title={t.rich('reset.title', accentTags)}
      subtitle={t('reset.subtitle', { email: resetEmail })}
      backHref={AUTH_ROUTES.forgot}
    >
      <form noValidate method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          id="resetOtp"
          label={t('reset.codeLabel')}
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
                  disabled={isSubmitting}
                  invalid={Boolean(errors.code)}
                  label={t('reset.codeLabel')}
                  describedBy={a11y['aria-describedby']}
                />
              )}
            />
          )}
        </Field>

        <PasswordField
          id="resetNewPassword"
          label={t('reset.newLabel')}
          error={errors.newPassword ? t(errors.newPassword.message) : null}
          registration={register('newPassword')}
          autoComplete="new-password"
          disabled={isSubmitting}
        >
          <PasswordChecklist value={newPassword} />
        </PasswordField>

        <PasswordField
          id="resetConfirmPassword"
          label={t('reset.confirmLabel')}
          error={errors.confirmPassword ? t(errors.confirmPassword.message) : null}
          registration={register('confirmPassword')}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <Button type="submit" variant="ink" loading={isSubmitting}>
          {t('reset.submit')}
        </Button>
      </form>

      <p className={cn('mt-6 text-center text-sm leading-5', tokens.textSecondary)}>
        {t('reset.noCode')}{' '}
        {secondsLeft === null ? null : secondsLeft > 0 ? (
          <span className={cn('tabular-nums', tokens.textMuted)}>
            {t('reset.resendIn', { time: formatSeconds(secondsLeft) })}
          </span>
        ) : (
          <button type="button" className={inkLink} onClick={resend} disabled={forgotPassword.isPending}>
            {t('reset.resend')}
          </button>
        )}
      </p>
    </AuthStep>
  );
}
