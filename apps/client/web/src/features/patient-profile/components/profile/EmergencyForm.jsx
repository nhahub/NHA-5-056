'use client';

import { PhoneCall } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { useUpdatePersonal } from '../../hooks/usePatientProfile';
import { useSectionForm } from '../../hooks/useSectionForm';
import { checkEmergency, emergencyBody, emergencyValues } from '../../lib/profile-form.mjs';
import { ProfileSection } from './ProfileSection';

/** Someone to call if something happens during a visit (a name and a mobile number, or neither) */
export function EmergencyForm({ profile, sourceKey }) {
  const t = useTranslations('patient.profile');
  const mutation = useUpdatePersonal();
  const form = useSectionForm({
    initial: emergencyValues(profile),
    sourceKey,
    mutation,
    check: (values) => checkEmergency(values, { ownPhone: profile.phone }),
    toBody: emergencyBody,
  });
  const { values, setValue, errors } = form;
  const error = (field) => (errors[field] ? t(`errors.${errors[field]}`) : undefined);

  return (
    <ProfileSection id="profile-emergency" icon={PhoneCall} title={t('sections.emergency.title')} hint={t('sections.emergency.hint')} form={form}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="profile-emergency-name" label={t('fields.emergencyName')} error={error('name')}>
          {(a11y) => <Input {...a11y} dir="auto" invalid={Boolean(errors.name)} value={values.name} onChange={(e) => setValue('name', e.target.value)} maxLength={80} placeholder={t('placeholders.emergencyName')} />}
        </Field>
        <Field id="profile-emergency-relation" label={t('fields.emergencyRelation')} error={error('relation')}>
          {(a11y) => <Input {...a11y} dir="auto" invalid={Boolean(errors.relation)} value={values.relation} onChange={(e) => setValue('relation', e.target.value)} maxLength={40} placeholder={t('placeholders.emergencyRelation')} />}
        </Field>
        <Field id="profile-emergency-phone" label={t('fields.emergencyPhone')} error={error('phone')} hint={t('hints.emergencyPhone')} className="sm:col-span-2">
          {(a11y) => (
            <Input {...a11y} invalid={Boolean(errors.phone)} type="tel" inputMode="tel" dir="ltr" value={values.phone} onChange={(e) => setValue('phone', e.target.value)} autoComplete="off" placeholder="01xxxxxxxxx" className="text-start rtl:text-right" />
          )}
        </Field>
      </div>
    </ProfileSection>
  );
}
