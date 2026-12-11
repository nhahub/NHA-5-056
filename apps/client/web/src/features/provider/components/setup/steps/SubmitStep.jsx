'use client';

import { useRouter } from '@/i18n/navigation';
import { AssessmentsCard } from '../AssessmentsCard';
import { setupStepRoute } from '../../../constants/routes';
import { PENDING_APPLICATION } from '../../../constants/statuses';
import { useProviderStatus } from '../../../hooks/useProviderStatus';
import { QueryError } from '../../common/QueryError';
import { ListSkeleton } from '../../common/Skeletons';
import { ApplicationStatusCard } from '../ApplicationStatusCard';
import { SubmitApplicationForm } from '../forms/SubmitApplicationForm';
import { StepGate } from './StepGate';

/** Sends the application; once it's sent (or approved) the step shows where it stands instead. */
export function SubmitStep() {
  const router = useRouter();
  const status = useProviderStatus();

  if (status.isLoading) return <ListSkeleton rows={3} />;
  if (status.isError) return <QueryError error={status.error} onRetry={status.refetch} />;

  const { application, progress, profile } = status;
  if (!profile) return <StepGate>{() => null}</StepGate>;
  if (profile.isApproved || PENDING_APPLICATION.has(application?.status)) {
    return <><ApplicationStatusCard application={application} interviewPassed={Boolean(status.verification?.interview?.passed)} /><AssessmentsCard verification={status.verification} className="mt-5" /></>;
  }
  return (
    <>
      {application ? <ApplicationStatusCard application={application} interviewPassed={Boolean(status.verification?.interview?.passed)} className="mb-6" /> : null}
      <SubmitApplicationForm
        progress={progress}
        previous={application}
        onSubmitted={() => router.push('/provider/setup')}
        backHref={setupStepRoute('documents')}
      />
    </>
  );
}
