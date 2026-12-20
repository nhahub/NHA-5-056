'use client';

import { BadgeCheck, HeartPulse, LockKeyhole, PenLine, RefreshCcw } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useUpdateMedical } from '../../hooks/usePatientProfile';
import { useSectionForm } from '../../hooks/useSectionForm';
import { CARE_NEED_CODES, MOBILITY_LEVELS, checkMedical, medicalBody, medicalValues } from '../../lib/profile-form.mjs';
import { ProfileSection } from './ProfileSection';
import { TagInput } from './TagInput';

/** Who stands behind the medical information: the patient, or a medical review of this exact content */
function SourceBadge({ medical }) {
  const t = useTranslations('patient.profile.medical.source');
  const format = useFormatter();
  if (medical.source === 'reviewed' && medical.review) {
    return (
      <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', tokens.fillSuccessSoft, tokens.textSuccess)}>
        <BadgeCheck aria-hidden="true" className="size-3.5" strokeWidth={2} />
        {t('reviewed', { date: medical.review.at ? format.dateTime(medical.review.at, { dateStyle: 'medium' }) : '' })}
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', tokens.surfaceAlt, tokens.textSecondary)}>
      {medical.reviewOutdated ? <RefreshCcw aria-hidden="true" className="size-3.5" strokeWidth={2} /> : <PenLine aria-hidden="true" className="size-3.5" strokeWidth={2} />}
      {medical.reviewOutdated ? t('outdated') : t('patient')}
    </span>
  );
}

/**
 * The private medical section. Only what helps the platform suggest care and helps a provider care safely: care
 * needs, conditions, allergies, medications, surgeries, mobility and notes. Saved as a whole.
 */
export function MedicalForm({ medical }) {
  const t = useTranslations('patient.profile');
  const tm = useTranslations('patient.profile.medical');
  // care needs and mobility levels are shared with the provider area, so they live in common
  const tc = useTranslations('common.care');
  const mutation = useUpdateMedical();
  const form = useSectionForm({
    initial: medicalValues(medical),
    sourceKey: medical.updatedAt ? String(medical.updatedAt.getTime?.() ?? medical.updatedAt) : 'none',
    mutation,
    check: checkMedical,
    toBody: medicalBody,
  });
  const { values, setValue, errors } = form;
  const error = (field) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);

  const toggleNeed = (code) =>
    setValue('careNeeds', values.careNeeds.includes(code) ? values.careNeeds.filter((item) => item !== code) : [...values.careNeeds, code]);
  const list = (field, { none } = {}) => (
    <TagInput
      id={`medical-${field}`}
      label={tm(`${field}.label`)}
      hint={tm(`${field}.hint`)}
      placeholder={tm(`${field}.placeholder`)}
      items={values[field]}
      onChange={(next) => setValue(field, next)}
      error={error(field)}
      none={
        none
          ? { checked: values.none[field], label: tm(`none.${field}`), onChange: (checked) => setValue('none', { ...values.none, [field]: checked }) }
          : undefined
      }
    />
  );

  return (
    <ProfileSection
      id="profile-medical"
      icon={HeartPulse}
      title={t('sections.medical.title')}
      hint={t('sections.medical.hint')}
      badge={<SourceBadge medical={medical} />}
      form={form}
      footerNote={medical.updatedAt ? tm('lastUpdate', { date: medical.updatedAt }) : null}
    >
      <p className={cn('flex items-start gap-2 rounded-xl p-3 text-sm', tokens.fillInfoSoft, tokens.text)}>
        <LockKeyhole aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', tokens.textInfo)} strokeWidth={1.75} />
        {tm('privacy')}
      </p>

      <fieldset className="flex flex-col gap-2">
        <legend className={cn('mb-1.5 text-sm leading-5 font-medium', tokens.textSecondary)}>{tm('careNeeds.label')}</legend>
        <p className={cn('text-sm', tokens.textMuted)}>{tm('careNeeds.hint')}</p>
        <div className="flex flex-wrap gap-2">
          {CARE_NEED_CODES.map((code) => {
            const on = values.careNeeds.includes(code);
            return (
              <button
                key={code}
                type="button"
                aria-pressed={on}
                onClick={() => toggleNeed(code)}
                className={cn('min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors', on ? tokens.chipActive : tokens.chip, tokens.focusRing)}
              >
                {tc(`needs.${code}`)}
              </button>
            );
          })}
        </div>
        {errors.careNeeds ? <p className={cn('text-sm', tokens.textError)}>{error('careNeeds')}</p> : null}
      </fieldset>

      <div className="grid gap-5 lg:grid-cols-2">
        {list('conditions')}
        {list('chronicDiseases', { none: true })}
        {list('allergies', { none: true })}
        {list('medications', { none: true })}
        {list('surgeries', { none: true })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Field id="medical-currentProblems" label={tm('currentProblems.label')} hint={tm('currentProblems.hint')} error={error('currentProblems')}>
          {(a11y) => <Textarea {...a11y} dir="auto" rows={3} maxLength={1000} value={values.currentProblems} onChange={(e) => setValue('currentProblems', e.target.value)} />}
        </Field>
        <Field id="medical-specialCareNeeds" label={tm('specialCareNeeds.label')} hint={tm('specialCareNeeds.hint')} error={error('specialCareNeeds')}>
          {(a11y) => <Textarea {...a11y} dir="auto" rows={3} maxLength={1000} value={values.specialCareNeeds} onChange={(e) => setValue('specialCareNeeds', e.target.value)} />}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={cn('mb-1.5 text-sm leading-5 font-medium', tokens.textSecondary)}>{tm('mobility.label')}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label={tm('mobility.label')}>
          {MOBILITY_LEVELS.map((level) => {
            const on = values.mobilityLevel === level;
            return (
              <button
                key={level}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setValue('mobilityLevel', on ? '' : level)}
                className={cn('min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors', on ? tokens.chipActive : tokens.chip, tokens.focusRing)}
              >
                {tc(`mobility.${level}`)}
              </button>
            );
          })}
        </div>
        <Field id="medical-mobilityNotes" label={tm('mobility.notes')} error={error('mobilityNotes')}>
          {(a11y) => <Input {...a11y} dir="auto" maxLength={300} value={values.mobilityNotes} onChange={(e) => setValue('mobilityNotes', e.target.value)} placeholder={tm('mobility.placeholder')} />}
        </Field>
      </fieldset>

      <Field id="medical-notes" label={tm('notes.label')} hint={tm('notes.hint')} error={error('notes')}>
        {(a11y) => <Textarea {...a11y} dir="auto" rows={3} maxLength={1000} value={values.notes} onChange={(e) => setValue('notes', e.target.value)} />}
      </Field>

      <div className={cn('flex items-start justify-between gap-4 rounded-xl border p-4', tokens.border)}>
        <div className="min-w-0">
          <p id="medical-share-label" className={cn('font-medium', tokens.text)}>{tm('share.label')}</p>
          <p className={cn('text-sm', tokens.textMuted)}>{tm('share.hint')}</p>
        </div>
        <Switch aria-labelledby="medical-share-label" checked={values.shareWithProviders} onCheckedChange={(checked) => setValue('shareWithProviders', checked)} />
      </div>
    </ProfileSection>
  );
}
