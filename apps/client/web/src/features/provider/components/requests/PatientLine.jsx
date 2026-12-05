'use client';

import { useLocale, useTranslations } from 'next-intl';
import { areaLabel } from '../../constants/egypt-areas';
import { useNow } from '../../hooks/useNow';
import { ageFrom, firstName } from '../../lib/format';

/**
 * "أم أحمد · 67 سنة · سموحة". Before a request is accepted only the first name and the district are shown;
 * the full name, phone and street address belong to the visit page.
 */
export function PatientLine({ request, full = false, className }) {
  const t = useTranslations('provider.patient');
  const locale = useLocale();
  const now = useNow();
  const { patient, location } = request;
  const age = ageFrom(patient.dateOfBirth, now);
  const parts = [
    full ? patient.name : firstName(patient.name),
    age !== null ? t('age', { age }) : null,
    patient.gender ? t(`gender.${patient.gender}`) : null,
    location.city || location.governorate ? areaLabel(location, locale) : null,
  ].filter(Boolean);

  return <p className={className}>{parts.join(' · ')}</p>;
}
