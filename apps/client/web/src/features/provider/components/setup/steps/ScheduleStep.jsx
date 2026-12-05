'use client';

import { setupStepRoute } from '../../../constants/routes';
import { ScheduleForm } from '../forms/ScheduleForm';
import { StepGate } from './StepGate';
import { useGoToStep } from './useGoToStep';

export function ScheduleStep() {
  const goTo = useGoToStep();
  return (
    <StepGate>
      {(profile) => <ScheduleForm profile={profile} onSaved={() => goTo('documents')} backHref={setupStepRoute('areas')} />}
    </StepGate>
  );
}
