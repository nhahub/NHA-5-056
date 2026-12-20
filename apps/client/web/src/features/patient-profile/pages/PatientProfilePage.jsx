'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { usePatientProfileQuery } from '../hooks/usePatientProfile';
import { AddressForm } from '../components/profile/AddressForm';
import { EmergencyForm } from '../components/profile/EmergencyForm';
import { MedicalForm } from '../components/profile/MedicalForm';
import { PersonalForm } from '../components/profile/PersonalForm';
import { ProfileHeader } from '../components/profile/ProfileHeader';

const SECTIONS = ['personal', 'address', 'emergency', 'medical'];

/**
 * The patient's profile: photo and completion on top, then one card per part (personal, address, emergency
 * contact, private medical information), each saved on its own.
 */
export function PatientProfilePage() {
  const t = useTranslations('patient.profile');
  const query = usePatientProfileQuery();

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-5" aria-busy="true">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Alert
        tone="error"
        action={<Button size="sm" variant="secondary" onClick={() => query.refetch()}>{t('actions.retry')}</Button>}
      >
        {t('errors.load')}
      </Alert>
    );
  }

  const { profile, medical, completion, identityStatus } = query.data;
  // a new key whenever the saved profile changes, so each form starts again from what was saved
  const sourceKey = String(profile.updatedAt?.getTime?.() ?? profile.updatedAt ?? 'new');

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className={cn('text-2xl leading-8 font-semibold', tokens.text)}>{t('title')}</h1>
        <p className={cn('mt-1 max-w-[70ch] text-sm', tokens.textSecondary)}>{t('subtitle')}</p>
      </div>
      <ProfileHeader profile={profile} completion={completion} identityStatus={identityStatus} />
      <div className="grid gap-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label={t('sectionsNav')} className="hidden lg:block">
          <ul className="sticky top-24 flex flex-col gap-1">
            {SECTIONS.map((section) => (
              <li key={section}>
                <a href={`#profile-${section}`} onClick={()=>window.dispatchEvent(new CustomEvent('tabibi:profile-section',{detail:`profile-${section}`}))} className={cn('block rounded-lg px-3 py-2 text-sm font-medium', tokens.navIdle, tokens.focusRing)}>
                  {t(`sections.${section}.title`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-5">
          <PersonalForm profile={profile} identityStatus={identityStatus} sourceKey={sourceKey} />
          <AddressForm profile={profile} sourceKey={sourceKey} />
          <EmergencyForm profile={profile} sourceKey={sourceKey} />
          <MedicalForm medical={medical} />
        </div>
      </div>
    </div>
  );
}
