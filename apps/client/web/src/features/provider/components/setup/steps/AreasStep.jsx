'use client';

import { setupStepRoute } from '../../../constants/routes';
import { AreasForm } from '../forms/AreasForm';
import { StepGate } from './StepGate';
import { useGoToStep } from './useGoToStep';

export function AreasStep() {
  const goTo = useGoToStep();
  return (
    <StepGate>
      {(profile) => <AreasForm profile={profile} onSaved={() => goTo('schedule')} backHref={setupStepRoute('profile')} />}
    </StepGate>
  );
}
