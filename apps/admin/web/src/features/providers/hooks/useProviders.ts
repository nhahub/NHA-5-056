/**
 * src/features/providers/hooks/useProviders.ts
 * ------------------------------------------------------------------
 * Custom hooks for provider applications with permission guards.
 */

import { useAccess } from '@/hooks/useAccess';
import type { BadgeVariant } from '@/components/ui/badge';
import type { ProviderApplicationStatus, ProviderApplicationListParams } from '../types';
import {
  useGetProviderApplicationsQuery,
  useGetProviderApplicationQuery,
  useLazyGetDocumentDownloadUrlQuery,
  useStartReviewMutation,
  useRequireInterviewMutation,
  useApproveApplicationMutation,
  useRejectApplicationMutation,
  useApproveDocumentMutation,
  useRejectDocumentMutation,
  useScheduleInterviewMutation,
  useUpdateInterviewMutation,
  useRescheduleInterviewMutation,
  useSetProviderAccountMutation,
} from '../api';

export function useProviderApplications(params: ProviderApplicationListParams = {}) {
  const { hasPermission } = useAccess();
  const canView = hasPermission('provider_applications');
  const { page = 1, limit = 20, ...filters } = params;

  const query = useGetProviderApplicationsQuery(
    { page, limit, ...filters },
    {
      skip: !canView,
      refetchOnFocus: false,
    }
  );

  return {
    ...query,
    applications: canView ? query.data?.applications || [] : [],
    total: canView ? query.data?.total || 0 : 0,
    currentPage: query.data?.page || 1,
    isLoading: query.isLoading && canView,
  };
}

export function useProviderApplication(id: string | undefined, enabled = true) {
  const { hasPermission } = useAccess();
  const canView = hasPermission('provider_applications') && enabled && Boolean(id);

  return useGetProviderApplicationQuery(id ?? '', {
    skip: !canView,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: 20000,
    skipPollingIfUnfocused: true,
  });
}

/**
 * Lazily request a short-lived, backend-generated download target for a single provider document.
 * The frontend never assembles object-storage URLs itself: the Admin API authorizes the request and
 * returns either a temporary presigned URL (R2) or an absolute legacy URL, which the browser opens
 * directly. Credentials and URL signing stay entirely on the backend.
 */
export function useDocumentDownloadUrl() {
  const [requestDownloadUrl, { isFetching }] = useLazyGetDocumentDownloadUrlQuery();

  return {
    requestDownloadUrl,
    isFetchingDownloadUrl: isFetching,
  };
}

export function useProviderApplicationActions() {
  const [startReviewTrigger, startReviewResult] = useStartReviewMutation();
  const [requireInterviewTrigger, requireInterviewResult] = useRequireInterviewMutation();
  const [approveTrigger, approveResult] = useApproveApplicationMutation();
  const [rejectTrigger, rejectResult] = useRejectApplicationMutation();
  const [approveDocumentTrigger] = useApproveDocumentMutation();
  const [rejectDocumentTrigger] = useRejectDocumentMutation();
  const [setAccountTrigger] = useSetProviderAccountMutation();

  return {
    startReview: startReviewTrigger,
    requireInterview: requireInterviewTrigger,
    approve: approveTrigger,
    reject: rejectTrigger,
    approveDocument: approveDocumentTrigger,
    rejectDocument: rejectDocumentTrigger,
    /** Suspend or reactivate the provider's account: { id, data: { active, reason } } */
    setAccount: setAccountTrigger,
    isLoading:
      startReviewResult.isLoading ||
      requireInterviewResult.isLoading ||
      approveResult.isLoading ||
      rejectResult.isLoading,
  };
}

export function useProviderAssessments() {
  const [scheduleInterviewTrigger, scheduleInterviewResult] = useScheduleInterviewMutation();
  const [updateInterviewTrigger, updateInterviewResult] = useUpdateInterviewMutation();
  const [rescheduleInterviewTrigger, rescheduleInterviewResult] = useRescheduleInterviewMutation();

  return {
    scheduleInterview: scheduleInterviewTrigger,
    updateInterview: updateInterviewTrigger,
    rescheduleInterview: rescheduleInterviewTrigger,
    isLoading:
      scheduleInterviewResult.isLoading ||
      updateInterviewResult.isLoading ||
      rescheduleInterviewResult.isLoading,
  };
}

/** Shared Badge variants keep every provider status on the same semantic tokens. */

export function getStatusBadgeVariant(status: ProviderApplicationStatus): BadgeVariant {
  switch (status) {
    case 'submitted':
      return 'info';
    case 'under_review':
      return 'warning';
    case 'interview_required':
      return 'secondary';
    case 'approved':
      return 'success';
    case 'rejected':
      return 'destructive';
    default:
      return 'outline';
  }
}

export function getDocumentStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'approved':
      return 'success';
    case 'rejected':
      return 'destructive';
    case 'pending':
    default:
      return 'warning';
  }
}

export function getAssessmentStatusBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'scheduled':
    case 'confirmed':
      return 'info';
    case 'completed':
      return 'success';
    case 'rescheduled':
      return 'secondary';
    case 'cancelled':
    default:
      return 'outline';
  }
}

export function getAssessmentResultBadgeVariant(result?: string): BadgeVariant {
  if (!result) return 'outline';
  switch (result) {
    case 'passed':
      return 'success';
    case 'failed':
      return 'destructive';
    case 'pending':
    default:
      return 'outline';
  }
}

export const PROVIDER_APPLICATION_STATUS_FILTERS: {
  value: ProviderApplicationStatus | 'all';
  label: string;
}[] = [
  { value: 'all', label: 'All Statuses' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'interview_required', label: 'Interview Required' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];
