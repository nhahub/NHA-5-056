import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { SetupStepShell } from '@/features/provider/components/setup/SetupStepShell';
import { AreasStep } from '@/features/provider/components/setup/steps/AreasStep';
import { DocumentsStep } from '@/features/provider/components/setup/steps/DocumentsStep';
import { ProfileStep } from '@/features/provider/components/setup/steps/ProfileStep';
import { ScheduleStep } from '@/features/provider/components/setup/steps/ScheduleStep';
import { SubmitStep } from '@/features/provider/components/setup/steps/SubmitStep';
import { SETUP_STEP_KEYS } from '@/features/provider/constants/setup-steps';

// Each step is its own client module, so a step page only loads the code of that step.
const STEP_VIEWS = {
  profile: ProfileStep,
  areas: AreasStep,
  schedule: ScheduleStep,
  documents: DocumentsStep,
  submit: SubmitStep,
};

export async function generateMetadata({ params }) {
  const { locale, step } = await params;
  if (!SETUP_STEP_KEYS.includes(step)) return {};
  const t = await getTranslations({ locale, namespace: 'provider.setup.steps' });
  return { title: t(`${step}.title`) };
}

export default async function SetupStepPage({ params }) {
  const { locale, step } = await params;
  if (!SETUP_STEP_KEYS.includes(step)) notFound();
  setRequestLocale(locale);
  const StepView = STEP_VIEWS[step];
  return (
    <SetupStepShell step={step}>
      <StepView />
    </SetupStepShell>
  );
}
