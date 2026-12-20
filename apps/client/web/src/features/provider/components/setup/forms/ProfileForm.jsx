'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { BIO_MAX_LENGTH } from '../../../constants/setup-steps';
import { useProfessions, useSaveProfile, useUploadPhoto } from '../../../hooks/useProviderProfile';
import { apiFieldErrors, providerErrorMessage } from '../../../lib/error-message';
import { educationKey, profileDefaults, profileSchema, toProfileBody } from '../../../schemas/profile-schema';
import { useProviderSession } from '../../shell/session-context';
import { StepActions } from '../StepActions';
import { CertificationFields } from './CertificationFields';
import { EducationFields } from './EducationFields';
import { PhotoPicker } from './PhotoPicker';
import { ProfessionPicker } from './ProfessionPicker';

const FORM_ID = 'provider-profile-form';

/** Step 1: who you are. Creates the profile (POST /profiles/provider upserts), then uploads the photo. */
export function ProfileForm({ profile, onSaved, backHref, submitLabel }) {
  const t = useTranslations('provider.profileForm');
  const tp = useTranslations('provider');
  const user = useProviderSession();
  const professions = useProfessions();
  const save = useSaveProfile();
  const uploadPhoto = useUploadPhoto();
  const [photoFile, setPhotoFile] = useState(null);
  const [photoProgress, setPhotoProgress] = useState(null);
  const [formError, setFormError] = useState(null);
  // Approved: the name stays as the ID card has it; a new profession or degree sends the profile back to review
  const approved = Boolean(profile?.isApproved);
  const [saved] = useState(() => ({ professionId: profile?.profession?.id ?? '', education: educationKey(profile?.education) }));

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: profileDefaults(profile, user?.fullName),
    mode: 'onTouched',
  });
  const bio = useWatch({ control, name: 'bio' }) ?? '';
  const professionId = useWatch({ control, name: 'professionId' });
  const education = useWatch({ control, name: 'education' });
  const backToReview = approved && (professionId !== saved.professionId || educationKey(education) !== saved.education);
  const fieldError = (key) => (errors[key]?.message ? tp(errors[key].message) : null);

  async function onSubmit(values) {
    setFormError(null);
    try {
      await save.mutateAsync(toProfileBody(values, { nameLocked: approved }));
    } catch (error) {
      const fields = apiFieldErrors(error);
      fields.forEach(({ field }) => setError(field, { message: 'validation.server' }));
      setFormError(providerErrorMessage(error, tp));
      return;
    }

    if (photoFile) {
      try {
        await uploadPhoto.mutateAsync({ file: photoFile, onProgress: setPhotoProgress });
        setPhotoFile(null);
      } catch (error) {
        setFormError(providerErrorMessage(error, tp));
        return;
      } finally {
        setPhotoProgress(null);
      }
    }

    toast.success(t('saved'));
    onSaved?.();
  }

  return (
    <>
      <form id={FORM_ID} noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
        {formError ? <Alert tone="error">{formError}</Alert> : null}

        <PhotoPicker
          name={profile?.fullName || user?.fullName}
          photoUrl={profile?.photoUrl}
          file={photoFile}
          onFileChange={setPhotoFile}
          progress={photoProgress}
          disabled={isSubmitting || save.isPending || uploadPhoto.isPending}
        />

        <Field id="fullName" label={t('fullName')} hint={approved ? t('fullNameLocked') : t('fullNameHint')} error={fieldError('fullName')}>
          {(a11y) => approved ? (
            <div className="relative">
              <Input {...a11y} readOnly aria-readonly="true" className={cn('cursor-default pe-10', tokens.surfaceAlt)} {...register('fullName')} />
              <Lock aria-hidden="true" className={cn('pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2', tokens.textMuted)} strokeWidth={1.75} />
            </div>
          ) : (
            <Input {...a11y} autoComplete="name" invalid={Boolean(errors.fullName)} {...register('fullName')} />
          )}
        </Field>

        <Field id="professionId" label={t('profession')} hint={profile ? t('professionHint') : null} error={fieldError('professionId')}>
          {(a11y) =>
            professions.isPending ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Skeleton className="h-[70px] rounded-xl" />
                <Skeleton className="h-[70px] rounded-xl" />
              </div>
            ) : professions.isError ? (
              <Alert tone="error">{providerErrorMessage(professions.error, tp)}</Alert>
            ) : (
              <Controller
                control={control}
                name="professionId"
                render={({ field }) => (
                  <ProfessionPicker
                    id={a11y.id}
                    professions={profile?.profession?.id && !professions.data?.some(p => p.id === profile.profession.id) ? [profile.profession, ...(professions.data ?? [])] : professions.data ?? []}
                    value={field.value}
                    onChange={field.onChange}
                    invalid={a11y['aria-invalid']}
                    describedBy={a11y['aria-describedby']}
                  />
                )}
              />
            )
          }
        </Field>

        <Field id="yearsOfExperience" label={t('years')} error={fieldError('yearsOfExperience')} className="max-w-48">
          {(a11y) => (
            <Input
              {...a11y}
              type="number"
              inputMode="numeric"
              min={0}
              max={60}
              dir="ltr"
              invalid={Boolean(errors.yearsOfExperience)}
              {...register('yearsOfExperience', { valueAsNumber: true })}
            />
          )}
        </Field>

        <Field id="bio" label={t('bio')} hint={t('bioHint')} error={fieldError('bio')}>
          {(a11y) => (
            <div>
              <Textarea {...a11y} rows={5} maxLength={BIO_MAX_LENGTH} invalid={Boolean(errors.bio)} {...register('bio')} />
              <p className={cn('mt-1 text-end text-xs tabular-nums', tokens.textMuted)} aria-hidden="true">
                {bio.length}/{BIO_MAX_LENGTH}
              </p>
            </div>
          )}
        </Field>

        <EducationFields control={control} register={register} errors={errors} />
        <CertificationFields control={control} register={register} errors={errors} />

        {backToReview ? <Alert tone="warning">{t('reviewWarning')}</Alert> : null}
      </form>

      <StepActions formId={FORM_ID} backHref={backHref} pending={isSubmitting} submitLabel={submitLabel} />
    </>
  );
}
