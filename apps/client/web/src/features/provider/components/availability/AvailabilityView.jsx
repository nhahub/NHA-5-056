'use client';

import { useTranslations } from 'next-intl';
import { accentTags } from '../common/accent';
import { PageHeader } from '../common/PageHeader';
import { SectionCard } from '../common/SectionCard';
import { AvailabilitySwitch } from '../home/AvailabilitySwitch';
import { AreasForm } from '../setup/forms/AreasForm';
import { ScheduleForm } from '../setup/forms/ScheduleForm';
import { StepGate } from '../setup/steps/StepGate';

/** /provider/availability — on/off for new requests, weekly hours and service areas, after setup. */
export function AvailabilityView() {
  const t = useTranslations('provider.availability');
  return (
    <div className="mx-auto w-full max-w-[760px]">
      <PageHeader title={t.rich('title', accentTags)} subtitle={t('subtitle')} />
      <StepGate>
        {(profile) => (
          <div className="flex flex-col gap-6">
            <AvailabilitySwitch profile={profile} />
            <SectionCard title={t('scheduleTitle')} titleId="availability-schedule">
              <ScheduleForm profile={profile} submitLabel={t('save')} />
            </SectionCard>
            <SectionCard title={t('areasTitle')} titleId="availability-areas">
              <AreasForm profile={profile} submitLabel={t('save')} />
            </SectionCard>
          </div>
        )}
      </StepGate>
    </div>
  );
}
