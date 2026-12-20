'use client';

import { BadgeCheck, Clock3, Lock, UserRound } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { patientProfileQueryKeys } from '../../api/query-keys';
import { useUpdatePersonal } from '../../hooks/usePatientProfile';
import { useSectionForm } from '../../hooks/useSectionForm';
import { checkPersonal, personalBody, personalValues } from '../../lib/profile-form.mjs';
import { ProfileSection } from './ProfileSection';

// "YYYY-MM-DD" as the reader writes dates (read as a calendar day, not a moment)
function formatDate(value, locale) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}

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

// The ID card is being reviewed or was accepted: the name and date of birth must stay as the card has them
const IDENTITY_LOCKED = ['pending', 'verified'];
const IDENTITY_FIELDS = ['fullName', 'dateOfBirth', 'gender'];

/** A field the ID card fixed: shown with a lock, not edited */
function LockedValue({ id, label, value, pending, t, className }) {
  const StatusIcon = pending ? Clock3 : BadgeCheck;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <span id={`${id}-label`} className={cn('text-sm leading-5 font-medium', tokens.textSecondary)}>{label}</span>
      <div aria-labelledby={`${id}-label`} className={cn('flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3.5', tokens.surfaceAlt, tokens.border)}>
        <span className={cn('flex min-w-0 items-center gap-2', value ? tokens.text : tokens.textMuted)}>
          <Lock aria-hidden="true" className={cn('size-4 shrink-0', tokens.textMuted)} strokeWidth={1.75} />
          <span className="truncate" dir="auto">{value || t('fields.notSet')}</span>
        </span>
        <span className={cn('inline-flex shrink-0 items-center gap-1 text-xs font-medium', pending ? tokens.textMuted : tokens.textSuccess)}>
          <StatusIcon aria-hidden="true" className="size-3.5" strokeWidth={2} />
          {pending ? t('identityLock.reviewing') : t('identityLock.matched')}
        </span>
      </div>
    </div>
  );
}

/** Name, date of birth, gender and language; phone and email are the account's (shown, not edited here) */
export function PersonalForm({ profile, identityStatus, sourceKey }) {
  const t = useTranslations('patient.profile');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const mutation = useUpdatePersonal();
  const locked = IDENTITY_LOCKED.includes(identityStatus);
  const pending = identityStatus === 'pending';
  const initial = personalValues(profile);
  // The page can be older than the review (the card was sent or accepted since): the server then refuses the name
  // and date of birth. Reload the profile so they show locked, and still save everything else that changed.
  const save = {
    isPending: mutation.isPending,
    mutate: (body, callbacks) => mutation.mutate(body, {
      ...callbacks,
      onError: (error) => {
        if (error?.code !== 'PROFILE_LOCKED') return callbacks.onError(error);
        queryClient.invalidateQueries({ queryKey: patientProfileQueryKeys.profile() });
        const rest = Object.fromEntries(Object.entries(body).filter(([field]) => !IDENTITY_FIELDS.includes(field)));
        if (!Object.keys(rest).length) return callbacks.onError(error);
        mutation.mutate(rest, callbacks);
      },
    }),
  };
  const form = useSectionForm({
    initial,
    sourceKey,
    mutation: save,
    check: (values) => checkPersonal(values, { locked }),
    toBody: (values) => personalBody(values, initial, { locked }),
  });
  const { values, setValue, errors } = form;
  const error = (field) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);
  // what the patient goes by on the site: free to change, before and after the ID check
  const displayNameField = (
    <Field id="profile-displayName" label={t('fields.displayName')} hint={t('hints.displayName')} error={error('displayName')} className="sm:col-span-2">
      {(a11y) => (
        <Input {...a11y} dir="auto" invalid={Boolean(errors.displayName)} value={values.displayName ?? ''} onChange={(e) => setValue('displayName', e.target.value)} autoComplete="nickname" maxLength={80} placeholder={t('placeholders.displayName')} />
      )}
    </Field>
  );

  return (
    <ProfileSection
      id="profile-personal"
      icon={UserRound}
      title={t('sections.personal.title')}
      hint={t('sections.personal.hint')}
      form={form}
      footerNote={locked ? (
        <span className="inline-flex items-start gap-1.5">
          <Lock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
          {pending ? t('identityLock.pendingNote') : t('identityLock.verifiedNote')}
        </span>
      ) : null}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {locked ? (
          <>
            <LockedValue id="profile-fullName" label={t('fields.verifiedName')} value={initial.fullName} pending={pending} t={t} className="sm:col-span-2" />
            {displayNameField}
            <LockedValue id="profile-dateOfBirth" label={t('fields.dateOfBirth')} value={formatDate(initial.dateOfBirth, locale)} pending={pending} t={t} />
            <LockedValue id="profile-gender" label={t('fields.gender')} value={initial.gender ? t(`genders.${initial.gender}`) : ''} pending={pending} t={t} />
          </>
        ) : (
          <>
            <Field id="profile-fullName" label={t('fields.fullName')} error={error('fullName')} hint={/[\u0600-\u06FF]/.test(values.fullName) ? null : t('hints.fullNameArabic')} className="sm:col-span-2">
              {(a11y) => (
                <Input {...a11y} dir="auto" invalid={Boolean(errors.fullName)} value={values.fullName} onChange={(e) => setValue('fullName', e.target.value)} autoComplete="name" maxLength={80} placeholder={t('placeholders.fullName')} />
              )}
            </Field>
            {displayNameField}
            <Field id="profile-dateOfBirth" label={t('fields.dateOfBirth')} error={error('dateOfBirth')} hint={t('hints.dateOfBirth')}>
              {(a11y) => (
                <Input {...a11y} type="date" invalid={Boolean(errors.dateOfBirth)} value={values.dateOfBirth} onChange={(e) => setValue('dateOfBirth', e.target.value)} autoComplete="bday" />
              )}
            </Field>
          </>
        )}
        {locked ? null : (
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
        )}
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
