'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button, inkLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { AUTH_ROUTES, INTENT_PROVIDER, ROLES } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useGoogleSignIn, useLogin } from '../../hooks/useAuthMutations';
import { useFinishAuth } from '../../hooks/useFinishAuth';
import { loginSchema } from '../../schemas/auth-schemas';
import { errorToMessage, getApiErrorField, getApiErrorKey } from '../../utils/error-message';
import { normalizeIdentifier } from '../../utils/phone';
import { accentTags } from '../accent';
import { AuthStep } from '../AuthStep';
import { GoogleButton } from '../GoogleButton';
import { MosaicStrip } from '../MosaicStrip';
import { PasswordField } from '../PasswordField';
import { ProviderBadge } from '../ProviderBadge';

export function LoginScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const finishAuth = useFinishAuth();
  const login = useLogin();
  const googleSignIn = useGoogleSignIn();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: '', password: '' },
    mode: 'onBlur',
  });

  async function onSubmit(values) {
    setFormError(null);
    const identifier = normalizeIdentifier(values.identifier);
    if (!identifier) {
      setError('identifier', { message: 'validation.identifierInvalid' }, { shouldFocus: true });
      return;
    }

    try {
      await login.mutateAsync({ identifier, password: values.password });
      await finishAuth();
    } catch (error) {
      if (error?.code === 'UNVERIFIED') {
        // The backend returns the user's email in the error data even when they logged in with a phone.
        const unverifiedEmail = error?.details?.data?.email || (identifier.includes('@') ? identifier.toLowerCase() : null);
        if (!unverifiedEmail) {
          setFormError(errorToMessage(error, t));
          return;
        }
        flow.update({
          verifyEmail: unverifiedEmail,
          verifyResendAvailableAt: null,
          verifyNeedsSend: true,
        });
        flow.go(AUTH_ROUTES.verify, { replace: true });
        return;
      }
      const field = getApiErrorField(error);
      if (field === 'password' || (!error?.code && (error?.status === 400 || error?.status === 401))) {
        setError('password', { message: 'errors.invalidCredentials' }, { shouldFocus: true });
        return;
      }
      if (field === 'identifier') {
        setError('identifier', { message: getApiErrorKey(error) }, { shouldFocus: true });
        return;
      }
      setFormError(errorToMessage(error, t));
    }
  }

  async function onGoogleCredential(credential) {
    setFormError(null);
    try {
      await googleSignIn.mutateAsync({
        credential,
        ...(flow.intent === INTENT_PROVIDER ? { role: ROLES.PROVIDER } : {}),
      });
      await finishAuth();
    } catch (error) {
      if (error?.code === 'ROLE_REQUIRED') {
        flow.setGoogleCredential(credential);
        flow.go(AUTH_ROUTES.role);
        return;
      }
      setFormError(errorToMessage(error, t, { fallback: 'errors.googleFailed' }));
    }
  }

  const busy = isSubmitting || googleSignIn.isPending;
  const isProvider = flow.intent === INTENT_PROVIDER;
  const returnQuery = flow.returnTo ? { returnTo: flow.returnTo } : {};

  return (
    <AuthStep
      lead={
        <>
          <MosaicStrip />
          {isProvider ? <ProviderBadge label={t('register.badge')} /> : null}
        </>
      }
      title={t.rich('login.title', accentTags)}
      subtitle={t('login.subtitle')}
      footer={
        <>
          <p className={cn('text-sm leading-5', tokens.textSecondary)}>
            {t('login.noAccount')}{' '}
            <Link href={{ pathname: AUTH_ROUTES.register, query: returnQuery }} className={inkLink}>
              {t('login.createAccount')}
            </Link>
          </p>
          <p className={cn('text-sm leading-5', tokens.textSecondary)}>
            {t('login.providerPrompt')}{' '}
            <Link
              href={{
                pathname: AUTH_ROUTES.register,
                query: { intent: INTENT_PROVIDER, ...returnQuery },
              }}
              className={inkLink}
            >
              {t('login.providerLink')}
            </Link>
          </p>
          <p className={cn('max-w-[300px] text-xs leading-[18px]', tokens.textMuted)}>
            {t.rich('login.legal', {
              terms: (chunks) => (
                <Link href="/terms" prefetch={false} className={cn(inkLink, 'font-medium underline')}>
                  {chunks}
                </Link>
              ),
              privacy: (chunks) => (
                <Link href="/privacy" prefetch={false} className={cn(inkLink, 'font-medium underline')}>
                  {chunks}
                </Link>
              ),
            })}
          </p>
        </>
      }
    >
      <form noValidate method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          id="identifier"
          label={t('login.identifierLabel')}
          error={errors.identifier ? t(errors.identifier.message) : null}
        >
          {(a11y) => (
            <Input
              {...a11y}
              {...register('identifier')}
              dir="auto"
              autoComplete="username"
              placeholder={t('login.identifierPlaceholder')}
              invalid={Boolean(errors.identifier)}
              disabled={busy}
            />
          )}
        </Field>

        <div className="flex flex-col gap-3">
          <PasswordField
            id="password"
            label={t('login.passwordLabel')}
            error={errors.password ? t(errors.password.message) : null}
            registration={register('password')}
            autoComplete="current-password"
            disabled={busy}
          />
          <div className="flex justify-end">
            <Link href={flow.hrefFor(AUTH_ROUTES.forgot)} className={cn(inkLink, 'text-sm')}>
              {t('login.forgot')}
            </Link>
          </div>
        </div>

        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <Button type="submit" variant="ink" loading={isSubmitting} disabled={googleSignIn.isPending}>
          {t('login.submit')}
        </Button>
      </form>

      <div className="mt-3">
        <GoogleButton
          onCredential={onGoogleCredential}
          onError={() => setFormError(t('errors.googleFailed'))}
          disabled={busy}
        />
      </div>
    </AuthStep>
  );
}
