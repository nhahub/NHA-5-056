'use client';

import { MapPin } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DISTRICTS, GOVERNORATES, districtLabel, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { useUpdatePersonal } from '../../hooks/usePatientProfile';
import { useSectionForm } from '../../hooks/useSectionForm';
import { addressBody, addressValues, checkAddress } from '../../lib/profile-form.mjs';
import { ProfileSection } from './ProfileSection';

/**
 * Where visits happen: governorate and area (used to find providers who cover them) and the street details the
 * provider of a booking needs. The full address is never shown on any public page.
 */
export function AddressForm({ profile, sourceKey }) {
  const t = useTranslations('patient.profile');
  const locale = useLocale();
  const mutation = useUpdatePersonal();
  const form = useSectionForm({ initial: addressValues(profile), sourceKey, mutation, check: checkAddress, toBody: addressBody });
  const { values, setValue, errors } = form;
  const error = (field) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);
  const districts = DISTRICTS[values.governorate] || [];

  const text = (field, { max, autoComplete, className, hint } = {}) => (
    <Field id={`profile-${field}`} label={t(`fields.${field}`)} error={error(field)} hint={hint} className={className}>
      {(a11y) => (
        <Input {...a11y} dir="auto" invalid={Boolean(errors[field])} value={values[field]} onChange={(e) => setValue(field, e.target.value)} maxLength={max} autoComplete={autoComplete} placeholder={t(`placeholders.${field}`)} />
      )}
    </Field>
  );

  return (
    <ProfileSection id="profile-address" icon={MapPin} title={t('sections.address.title')} hint={t('sections.address.hint')} form={form}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="profile-governorate" label={t('fields.governorate')} error={error('governorate')}>
          {(a11y) => (
            <Select
              {...a11y}
              invalid={Boolean(errors.governorate)}
              value={values.governorate}
              onChange={(e) => {
                setValue('governorate', e.target.value);
                setValue('area', '');
              }}
              placeholder={t('placeholders.governorate')}
              options={GOVERNORATES.map((item) => ({ value: item.value, label: governorateLabel(item.value, locale) }))}
            />
          )}
        </Field>
        <Field id="profile-area" label={t('fields.area')} error={error('area')} hint={districts.length ? t('hints.area') : null}>
          {(a11y) => (
            <>
              <Input
                {...a11y}
                invalid={Boolean(errors.area)}
                value={values.area}
                onChange={(e) => setValue('area', e.target.value)}
                list="profile-area-options"
                maxLength={80}
                autoComplete="address-level2"
                placeholder={t('placeholders.area')}
                disabled={!values.governorate}
              />
              <datalist id="profile-area-options">
                {districts.map((item) => (
                  <option key={item.value} value={item.value}>{districtLabel(item.value, locale)}</option>
                ))}
              </datalist>
            </>
          )}
        </Field>
        {text('street', { max: 160, autoComplete: 'address-line1', className: 'sm:col-span-2' })}
        {text('building', { max: 40 })}
        <div className="grid grid-cols-2 gap-4">
          {text('floor', { max: 20 })}
          {text('apartment', { max: 20 })}
        </div>
        {text('landmark', { max: 160, className: 'sm:col-span-2', hint: t('hints.landmark') })}
      </div>
    </ProfileSection>
  );
}
