'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { House, Stethoscope, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { RadioGroup } from 'radix-ui';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Alert } from '@/components/ui/Alert';
import { Button, inkLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { AUTH_ROUTES, INTENT_PROVIDER, RESEND_SECONDS, ROLES } from '../../constants';
import { useAuthFlow } from '../../hooks/useAuthFlow';
import { useRegister } from '../../hooks/useAuthMutations';
import { registerSchema } from '../../schemas/auth-schemas';
import { errorToMessage, getApiErrorField, getApiErrorKey } from '../../utils/error-message';
import { nextResendAt } from '../../utils/format-time';
import { normalizePhone } from '../../utils/phone';
import { accentTags } from '../accent';
import { AuthStep } from '../AuthStep';
import { FeaturedIcon } from '../FeaturedIcon';
import { PasswordChecklist } from '../PasswordChecklist';
import { PasswordField } from '../PasswordField';
import { PhoneField } from '../PhoneField';
import { ProviderBadge } from '../ProviderBadge';
import { RoleCard } from '../RoleCard';

const LATIN_LETTERS = /[A-Za-z]/;
const REGISTER_FIELDS = new Set(['fullName', 'email', 'phone', 'password', 'role']);

export function RegisterScreen() {
  const t = useTranslations('auth');
  const flow = useAuthFlow();
  const registerAccount = useRegister();
  const [formError, setFormError] = useState(null);

  const isProvider = flow.intent === INTENT_PROVIDER;
  const defaultRole = isProvider ? ROLES.PROVIDER : ROLES.PATIENT;

  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      role: defaultRole,
    },
    mode: 'onBlur',
  });

  const password = useWatch({ control, name: 'password' });
  const fullName = useWatch({ control, name: 'fullName' });

  async function onSubmit(values) {
    setFormError(null);
    const localPhone = normalizePhone(values.phone);
    if (!localPhone) {
      setError('phone', { message: 'validation.phoneInvalid' }, { shouldFocus: true });
      return;
    }

    try {
      await registerAccount.mutateAsync({
        fullName: values.fullName.trim().replace(/\s+/g, ' '),
        email: values.email.trim().toLowerCase(),
        phone: localPhone,
        password: values.password,
        role: values.role,
      });
      // The backend sends the verification OTP automatically on registration.
      flow.update({
        verifyEmail: values.email.trim().toLowerCase(),
        verifyResendAvailableAt: nextResendAt(RESEND_SECONDS),
        verifyNeedsSend: false,
      });
      flow.go(AUTH_ROUTES.verify, { replace: true });
    } catch (error) {
      const field = getApiErrorField(error);
      if (field && REGISTER_FIELDS.has(field)) {
        setError(field, { message: getApiErrorKey(error) }, { shouldFocus: true });
        return;
      }
      setFormError(errorToMessage(error, t));
    }
  }

  const showArabicHint = LATIN_LETTERS.test(fullName ?? '');

  return (
    <AuthStep
      lead={
        <>
          <FeaturedIcon icon={UserRound} />
          {isProvider ? <ProviderBadge label={t('register.badge')} /> : null}
        </>
      }
      title={t.rich('register.title', accentTags)}
      subtitle={t(isProvider ? 'register.providerSubtitle' : 'register.subtitle')}
      footer={
        <p className={cn('text-sm leading-5', tokens.textSecondary)}>
          {t('register.haveAccount')}{' '}
          <Link href={flow.hrefFor(AUTH_ROUTES.login)} className={inkLink}>
            {t('register.signIn')}
          </Link>
        </p>
      }
    >
      <form noValidate method="post" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
        <Field
          id="fullName"
          label={t('register.nameLabel')}
          hint={showArabicHint ? t('register.nameArabicHint') : t('register.nameHint')}
          error={errors.fullName ? t(errors.fullName.message) : null}
        >
          {(a11y) => (
            <Input
              {...a11y}
              {...register('fullName')}
              autoComplete="name"
              invalid={Boolean(errors.fullName)}
              disabled={isSubmitting}
            />
          )}
        </Field>

        <Field
          id="email"
          label={t('register.emailLabel')}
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

        <PhoneField
          control={control}
          label={t('register.phoneLabel')}
          error={errors.phone ? t(errors.phone.message) : null}
          disabled={isSubmitting}
        />

        <PasswordField
          id="registerPassword"
          label={t('register.passwordLabel')}
          error={errors.password ? t(errors.password.message) : null}
          registration={register('password')}
          autoComplete="new-password"
          disabled={isSubmitting}
        >
          <PasswordChecklist value={password} />
        </PasswordField>

        <div className="flex flex-col gap-2">
          <span className={cn('text-sm leading-5 font-medium', tokens.textSecondary)}>{t('register.roleLabel')}</span>
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <RadioGroup.Root
                value={field.value}
                onValueChange={field.onChange}
                aria-label={t('register.roleLabel')}
                className="flex flex-col gap-3"
              >
                <RoleCard
                  value={ROLES.PATIENT}
                  icon={House}
                  title={t('role.patientTitle')}
                  description={t('role.patientDescription')}
                />
                <RoleCard
                  value={ROLES.PROVIDER}
                  icon={Stethoscope}
                  title={t('role.providerTitle')}
                  description={t('role.providerDescription')}
                />
              </RadioGroup.Root>
            )}
          />
        </div>

        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <Button type="submit" variant="ink" loading={isSubmitting}>
          {t('register.submit')}
        </Button>
      </form>
    </AuthStep>
  );
}
