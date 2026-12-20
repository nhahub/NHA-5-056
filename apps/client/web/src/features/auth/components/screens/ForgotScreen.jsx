'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { AUTH_ROUTES, RESEND_SECONDS } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useForgotPassword } from '../../hooks/useAuthMutations';
import { forgotPasswordSchema } from '../../schemas/auth-schemas';
import { errorToMessage } from '../../utils/error-message';
import { nextResendAt } from '../../utils/format-time';
import { accentTags } from '../accent';
import { AuthStep } from '../AuthStep';
import { FeaturedIcon } from '../FeaturedIcon';

export function ForgotScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const forgotPassword = useForgotPassword();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: flow.resetEmail ?? '' },
    mode: 'onBlur',
  });

  async function onSubmit(values) {
    setFormError(null);
    const email = values.email.trim().toLowerCase();
    try {
      await forgotPassword.mutateAsync({ email });
      flow.update({
        resetEmail: email,
        resendAvailableAt: nextResendAt(RESEND_SECONDS),
      });
      flow.go(AUTH_ROUTES.reset);
    } catch (error) {
      setFormError(errorToMessage(error, t));
    }
  }

  return (
    <AuthStep
      lead={<FeaturedIcon icon={KeyRound} />}
      title={t.rich('forgot.title', accentTags)}
      subtitle={t('forgot.subtitle')}
      backHref={AUTH_ROUTES.login}
    >
      <form noValidate method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          id="forgotEmail"
          label={t('forgot.emailLabel')}
          error={errors.email ? t(errors.email.message) : null}
        >
          {(a11y) => (
            <Input
              {...a11y}
              {...register('email')}
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="name@example.com"
              invalid={Boolean(errors.email)}
              disabled={isSubmitting}
            />
          )}
        </Field>
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        <Button type="submit" variant="ink" loading={isSubmitting}>
          {t('forgot.submit')}
        </Button>
      </form>
    </AuthStep>
  );
}
