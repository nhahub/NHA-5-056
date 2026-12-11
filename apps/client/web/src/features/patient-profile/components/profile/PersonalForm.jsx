'use client';

import { BadgeCheck, Lock, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useUpdatePersonal } from '../../hooks/usePatientProfile';
import { useSectionForm } from '../../hooks/useSectionForm';
import { checkPersonal, personalBody, personalValues } from '../../lib/profile-form.mjs';
import { ProfileSection } from './ProfileSection';

function ReadOnlyValue({ label, value, verified, t }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className={cn('text-sm leading-5 font-medium', tokens.textSecondary)}>{label}</span>
      <div className={cn('flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3.5', tokens.surfaceAlt, tokens.border)}>
        <span className={cn('truncate', value ? tokens.text : tokens.textMuted)} dir="ltr">{value || t('fields.notSet')}</span>
        {value ? (
          <span className={cn('inline-flex shrink-0 items-center gap-1 text-xs font-medium', verified ? tokens.textSuccess : tokens.textMuted)}>
            {verified ? <BadgeCheck aria-hidden="true" className="size-3.5" strokeWidth={2} /> : null}
            {verified ? t('fields.verified') : t('fields.notVerified')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Name, date of birth, gender and language; phone and email are the account's (shown, not edited here) */
export function PersonalForm({ profile, identityStatus, sourceKey }) {
  const t = useTranslations('patient.profile');
  const mutation = useUpdatePersonal();
  const locked = identityStatus === 'verified';
  const initial = personalValues(profile);
  const form = useSectionForm({
    initial,
    sourceKey,
    mutation,
    check: (values) => checkPersonal(values, { locked }),
    toBody: (values) => personalBody(values, initial, { locked }),
  });
  const { values, setValue, errors } = form;
  const error = (field) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);

  return (
    <ProfileSection
      id="profile-personal"
      icon={UserRound}
      title={t('sections.personal.title')}
      hint={t('sections.personal.hint')}
      form={form}
      footerNote={locked ? (
        <span className="inline-flex items-center gap-1.5">
          <Lock aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
          {t('locked')}
        </span>
      ) : null}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="profile-fullName" label={t('fields.fullName')} error={error('fullName')} className="sm:col-span-2">
          {(a11y) => (
            <Input {...a11y} dir="auto" invalid={Boolean(errors.fullName)} value={values.fullName} onChange={(e) => setValue('fullName', e.target.value)} autoComplete="name" maxLength={80} disabled={locked} placeholder={t('placeholders.fullName')} />
          )}
        </Field>
        <Field id="profile-dateOfBirth" label={t('fields.dateOfBirth')} error={error('dateOfBirth')} hint={locked ? null : t('hints.dateOfBirth')}>
          {(a11y) => (
            <Input {...a11y} type="date" invalid={Boolean(errors.dateOfBirth)} value={values.dateOfBirth} onChange={(e) => setValue('dateOfBirth', e.target.value)} autoComplete="bday" disabled={locked} />
          )}
        </Field>
        <Field id="profile-gender" label={t('fields.gender')} error={error('gender')}>
          {(a11y) => (
            <Select
              {...a11y}
              invalid={Boolean(errors.gender)}
              value={values.gender}
              onChange={(e) => setValue('gender', e.target.value)}
              placeholder={t('placeholders.gender')}
              options={[{ value: 'male', label: t('genders.male') }, { value: 'female', label: t('genders.female') }]}
            />
          )}
        </Field>
        <Field id="profile-language" label={t('fields.preferredLanguage')} hint={t('hints.preferredLanguage')} className="sm:col-span-2">
          {(a11y) => (
            <Select
              {...a11y}
              value={values.preferredLanguage}
              onChange={(e) => setValue('preferredLanguage', e.target.value)}
              placeholder={t('placeholders.language')}
              options={[{ value: 'ar', label: t('languages.ar') }, { value: 'en', label: t('languages.en') }]}
            />
          )}
        </Field>
        <ReadOnlyValue label={t('fields.phone')} value={profile.phone} verified={profile.phoneVerified} t={t} />
        <ReadOnlyValue label={t('fields.email')} value={profile.email} verified={profile.emailVerified} t={t} />
      </div>
    </ProfileSection>
  );
}
