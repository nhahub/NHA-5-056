'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';
import { FormField } from '@/components/forms/FormField';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { GOVERNORATES, DISTRICTS, governorateLabel, districtLabel } from '@/features/provider/constants/egypt-areas';
import { updatePatientProfileSchema, PROFILE_ERROR_CODES } from '../schemas/patient-profile-schemas';

/**
 * Patient Profile Form
 * Edit: fullName, dateOfBirth, gender, location
 * Respects: profile lock after identity verification
 */
export function PatientProfileForm({ profile, identityStatus, isUpdating, onUpdateProfile, onError }) {
  const t = useTranslations('patient.profile');
  const [isLocked, setIsLocked] = useState(identityStatus === 'verified');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isDirty },
    reset,
  } = useForm({
    resolver: zodResolver(updatePatientProfileSchema),
    defaultValues: {
      fullName: profile?.fullName || '',
      dateOfBirth: profile?.dateOfBirth
        ? new Date(profile.dateOfBirth).toISOString().split('T')[0]
        : '',
      gender: profile?.gender || '',
      location: {
        governorate: profile?.location?.governorate || '',
        city: profile?.location?.city || '',
        address: profile?.location?.address || '',
      },
    },
  });

  const selectedGovernorate = watch('location.governorate');
  const selectedCity = watch('location.city');

  // Reset city when governorate changes
  useEffect(() => {
    if (selectedGovernorate) {
      const citiesForGov = DISTRICTS[selectedGovernorate];
      // If selected city is not in the new governorate's cities, reset it
      if (selectedCity && citiesForGov) {
        const cityExists = citiesForGov.some(c => c.value === selectedCity);
        if (!cityExists) {
          setValue('location.city', '', { shouldDirty: true, shouldValidate: true });
        }
      }
    } else {
      // If no governorate selected, clear city
      if (selectedCity) {
        setValue('location.city', '', { shouldDirty: true, shouldValidate: true });
      }
    }
  }, [selectedGovernorate, selectedCity, setValue]);

  const handleFormSubmit = async (data) => {
    try {
      onUpdateProfile(data);
    } catch (error) {
      if (error?.response?.data?.code && PROFILE_ERROR_CODES[error.response.data.code]) {
        onError(PROFILE_ERROR_CODES[error.response.data.code]);
      }
    }
  };

  const governorateOptions = [
    { value: '', label: t('fields.governorate') },
    ...GOVERNORATES.map((g) => ({
      value: g.value,
      label: governorateLabel(g.value, 'en'),
    })),
  ];

  const cities = selectedGovernorate && DISTRICTS[selectedGovernorate]
    ? DISTRICTS[selectedGovernorate]
    : [];

  const cityOptions = [
    { value: '', label: t('fields.city') },
    ...cities.map((c) => ({
      value: c.value,
      label: districtLabel(c.value, 'en'),
    })),
  ];

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5">
      {/* Profile Lock Warning */}
      {isLocked && (
        <Alert tone="warning">
          {t('profileLocked')}
        </Alert>
      )}

      {/* Full Name */}
      <FormField
        label={t('fields.fullName')}
        error={errors.fullName?.message}
        required
        disabled={isLocked}
      >
        <Input
          {...register('fullName')}
          type="text"
          placeholder={t('placeholders.fullName')}
          disabled={isLocked}
        />
      </FormField>

      {/* Date of Birth */}
      <FormField
        label={t('fields.dateOfBirth')}
        error={errors.dateOfBirth?.message}
        required
        disabled={isLocked}
      >
        <Input
          {...register('dateOfBirth')}
          type="date"
          disabled={isLocked}
        />
      </FormField>

      {/* Gender */}
      <FormField 
        label={t('fields.gender')} 
        error={errors.gender?.message}
        required
      >
        <Select
          {...register('gender')}
          options={[
            { value: '', label: t('selectGender') },
            { value: 'male', label: t('genders.male') },
            { value: 'female', label: t('genders.female') },
          ]}
        />
      </FormField>

      {/* Location: Governorate */}
      <FormField label={t('fields.governorate')} error={errors.location?.governorate?.message} required>
        <Select
          {...register('location.governorate')}
          options={governorateOptions}
        />
      </FormField>

      {/* Location: City */}
      {selectedGovernorate && cities.length > 0 && (
        <FormField label={t('fields.city')} error={errors.location?.city?.message} required>
          <Select
            {...register('location.city')}
            options={cityOptions}
          />
        </FormField>
      )}

      {selectedGovernorate && cities.length === 0 && (
        <Alert tone="info" className="text-sm">
          {t('noCitiesAvailable')}
        </Alert>
      )}

      {/* Location: Address */}
      <FormField label={t('fields.address')} error={errors.location?.address?.message}>
        <Input
          {...register('location.address')}
          type="text"
          placeholder={t('placeholders.address')}
        />
      </FormField>

      {/* Submit Button */}
      <div className="flex gap-2 pt-4">
        <Button
          type="submit"
          disabled={!isDirty || isUpdating || isLocked}
          loading={isUpdating}
        >
          {t('actions.saveProfile')}
        </Button>
        {isDirty && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => reset()}
            disabled={isUpdating}
          >
            {t('actions.cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}
