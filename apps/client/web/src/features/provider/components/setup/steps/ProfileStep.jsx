'use client';

import { PROVIDER_ROUTES } from '../../../constants/routes';
import { ProfileForm } from '../forms/ProfileForm';
import { StepGate } from './StepGate';
import { useGoToStep } from './useGoToStep';

export function ProfileStep() {
  const goTo = useGoToStep();
  return (
    <StepGate requireProfile={false}>
      {(profile) => <ProfileForm profile={profile} onSaved={() => goTo('areas')} backHref={PROVIDER_ROUTES.setup} />}
    </StepGate>
  );
}
