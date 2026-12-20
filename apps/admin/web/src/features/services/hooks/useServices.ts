/**
 * src/features/services/hooks/useServices.ts
 * ------------------------------------------------------------------
 * Custom hooks for services with URL-synced filters, status helpers, and action hooks.
 */

import { useCallback } from 'react';
import { catalogError } from '../catalogPublication';
import { useSearchParams } from 'react-router';
import { queryErrorCode, queryErrorDetails, queryErrorMessage, queryErrorStatus } from '@/lib/queryError';
import {
  useGetCatalogItemsQuery,
  useGetCatalogItemQuery,
  useCreateCatalogItemMutation,
  useUpdateCatalogItemMutation,
  usePublishCatalogItemMutation,
  useActivateCatalogItemMutation,
  useDeactivateCatalogItemMutation,
  useArchiveCatalogItemMutation,
  useGetServiceCategoriesQuery,
  useGetOnlineExamsQuery,
  useGetOnlineExamQuery,
  useCreateOnlineExamMutation,
  useUpdateOnlineExamMutation,
  usePublishOnlineExamMutation,
  useArchiveOnlineExamMutation,
  useGetExamAttemptsQuery,
  useGetExamAttemptQuery,
  useGradeExamAttemptMutation,
  useReleaseExamAttemptMutation,
  useGetQuestionBankQuery,
  useCreateQuestionBankEntryMutation,
  useUpdateQuestionBankEntryMutation,
  useArchiveQuestionBankEntryMutation,
  useGetServiceCardsQuery,
  useGetServiceApplicationsQuery,
  useGetServiceApplicationQuery,
  useLazyGetServiceApplicationDocumentDownloadUrlQuery,
  useApproveServiceApplicationDocumentMutation,
  useRejectServiceApplicationDocumentMutation,
  useAddServiceApplicationNoteMutation,
  useStartServiceApplicationReviewMutation,
  useApproveServiceApplicationRequirementsMutation,
  useRequestServiceApplicationInfoMutation,
  useSetServiceApplicationAssessmentMutation,
  useScheduleServiceApplicationPracticalMutation,
  useUpdateServiceApplicationPracticalMutation,
  useStartServiceApplicationPracticalMutation,
  useRecordServiceApplicationPracticalResultMutation,
  useCancelServiceApplicationPracticalMutation,
  useReviewServiceApplicationRescheduleMutation,
  useAssignServiceApplicationOnlineExamMutation,
  useAllowServiceApplicationRetakeMutation,
  useApproveServiceApplicationMutation,
  useRejectServiceApplicationMutation,
  useRevokeServiceApplicationMutation,
} from '../api';
import type {
  ServiceCatalogListParams,
  ServiceCatalogStatus,
  CatalogAssessmentFilter,
  ServiceCategoryListParams,
  OnlineExamListParams,
  OnlineExamWriteRequest,
  OnlineExamUpdateRequest,
  ExamAttemptListParams,
  GradeAttemptRequest,
  ServiceCardListParams,
  ServiceCatalogItem,
  ServiceCard,
  ServiceApplicationListItem,
  ServiceApplicationListParams,
  ServiceApplicationStatus,
  ServiceApplicationDetail,
  ApproveRequirementsRequest,
  RequestInfoRequest,
  SetAssessmentRequest,
  SchedulePracticalRequest,
  RecordPracticalResultRequest,
  ReviewRescheduleRequest,
  AssignOnlineExamRequest,
  AllowRetakeRequest,
  RejectApplicationRequest,
  RevokeApplicationRequest,
  RejectServiceDocumentRequest,
  AddInternalNoteRequest,
} from '../types';

export type {
  ServiceCatalogItem,
  ServiceCard,
  ServiceApplicationListItem,
  ServiceApplicationStatus,
  ServiceApplicationDetail,
};

function wrapError(error: unknown, fallback: string) {
  return {
    success: false as const,
    error: queryErrorMessage(error, fallback),
    code: queryErrorCode(error),
    details: queryErrorDetails(error),
    status: queryErrorStatus(error),
  };
}

// ============= Service Catalog Helpers =============

/** Lifecycle badge styling for a catalog service (draft / published / archived). */
export const getCatalogStatusBadgeClass = (status: ServiceCatalogStatus) => {
  switch (status) {
    case 'published':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'draft':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
    case 'archived':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export const getCatalogStatusLabel = (status: ServiceCatalogStatus) => {
  switch (status) {
    case 'published':
      return 'Published';
    case 'draft':
      return 'Draft';
    case 'archived':
      return 'Archived';
    default:
      return 'Unknown';
  }
};

// Service Catalog list hook with URL-synced filters
export function useCatalogList(initialFilters?: ServiceCatalogListParams, enabled = true) {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parseInt(searchParams.get('page') || String(initialFilters?.page ?? 1), 10);
  const status = (searchParams.get('status') as ServiceCatalogListParams['status']) || initialFilters?.status || 'all';
  const assessmentType = (searchParams.get('assessmentType') as CatalogAssessmentFilter) || initialFilters?.assessmentType || undefined;
  const categoryId = searchParams.get('categoryId') || initialFilters?.categoryId || undefined;
  const professionId = searchParams.get('professionId') || initialFilters?.professionId || undefined;
  const q = searchParams.get('q') || initialFilters?.q || undefined;

  const params: ServiceCatalogListParams = {
    page,
    limit: 20,
    status: status === 'all' ? undefined : status,
    assessmentType,
    categoryId,
    professionId,
    q,
  };

  const { data, isLoading, isFetching, refetch, error } = useGetCatalogItemsQuery(params, {skip: !enabled});

  const handleFilterChange = useCallback(
    (filters: ServiceCatalogListParams) => {
      const newParams = new URLSearchParams();
      if (filters.status && filters.status !== 'all') newParams.set('status', filters.status);
      if (filters.assessmentType) newParams.set('assessmentType', filters.assessmentType);
      if (filters.categoryId) newParams.set('categoryId', filters.categoryId);
      if (filters.professionId) newParams.set('professionId', filters.professionId);
      if (filters.q) newParams.set('q', filters.q);
      if (filters.page && filters.page > 1) newParams.set('page', String(filters.page));
      setSearchParams(newParams, { replace: true });
    },
    [setSearchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const newParams = new URLSearchParams(searchParams);
      if (newPage > 1) newParams.set('page', String(newPage));
      else newParams.delete('page');
      setSearchParams(newParams, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  return {
    items: data?.catalogItems || [],
    total: data?.total || 0,
    currentPage: data?.page || 1,
    isLoading,
    isFetching,
    refetch,
    error,
    currentFilters: {
      page,
      status: status as ServiceCatalogListParams['status'],
      assessmentType,
      categoryId,
      professionId,
      q,
    },
    handleFilterChange,
    handlePageChange,
  };
}

// Service Categories list (used by the catalog filter and the categories surface)
export function useServiceCategories(active: ServiceCategoryListParams['active'] = 'all', enabled = true) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetServiceCategoriesQuery({ active }, {skip: !enabled});

  return {
    categories: data ?? [],
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}

// Online exams list + summary
export function useOnlineExams(params?: OnlineExamListParams) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetOnlineExamsQuery(params ?? { limit: 100 });

  return {
    exams: data?.exams ?? [],
    summary: data?.summary ?? null,
    total: data?.total ?? 0,
    currentPage: data?.page ?? 1,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}

// Service Catalog detail hook
export function useCatalogDetail(id: string | null) {
  const { data, isLoading, refetch, error } = useGetCatalogItemQuery(id || '', {
    skip: !id,
  });

  return {
    item: data?.catalogItem || null,
    isLoading,
    refetch,
    error,
  };
}

// Service Catalog actions
export function useCatalogActions() {
  const [createCatalogItem] = useCreateCatalogItemMutation();
  const [updateCatalogItem] = useUpdateCatalogItemMutation();
  const [publishCatalogItem] = usePublishCatalogItemMutation();
  const [activateCatalogItem] = useActivateCatalogItemMutation();
  const [deactivateCatalogItem] = useDeactivateCatalogItemMutation();
  const [archiveCatalogItem] = useArchiveCatalogItemMutation();

  const handleCreate = useCallback(
    async (data: Parameters<typeof createCatalogItem>[0]) => {
      try {
        const result = await createCatalogItem(data).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        return { success: false, error: catalogError(error, 'Failed to create catalog item') };
      }
    },
    [createCatalogItem]
  );

  const handleUpdate = useCallback(
    async (id: string, data: Parameters<typeof updateCatalogItem>[0]['data']) => {
      try {
        const result = await updateCatalogItem({ id, data }).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        return { success: false, error: catalogError(error, 'Failed to update catalog item') };
      }
    },
    [updateCatalogItem]
  );

  const handlePublish = useCallback(
    async (id: string) => {
      try {
        const result = await publishCatalogItem(id).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        return { success: false, error: catalogError(error, 'Failed to publish catalog item') };
      }
    },
    [publishCatalogItem]
  );

  const handleActivate = useCallback(
    async (id: string) => {
      try {
        const result = await activateCatalogItem(id).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        return { success: false, error: catalogError(error, 'Failed to activate catalog item') };
      }
    },
    [activateCatalogItem]
  );

  const handleDeactivate = useCallback(
    async (id: string) => {
      try {
        const result = await deactivateCatalogItem(id).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        const err = error as { data?: { message?: string } };
        return { success: false, error: err.data?.message || 'Failed to deactivate catalog item' };
      }
    },
    [deactivateCatalogItem]
  );

  const handleArchive = useCallback(
    async (id: string) => {
      try {
        const result = await archiveCatalogItem(id).unwrap();
        return { success: true, item: result.catalogItem };
      } catch (error: unknown) {
        const err = error as { data?: { message?: string } };
        return { success: false, error: err.data?.message || 'Failed to archive catalog item' };
      }
    },
    [archiveCatalogItem]
  );

  return {
    createCatalogItem: handleCreate,
    updateCatalogItem: handleUpdate,
    publishCatalogItem: handlePublish,
    activateCatalogItem: handleActivate,
    deactivateCatalogItem: handleDeactivate,
    archiveCatalogItem: handleArchive,
  };
}

// ============= Service Cards Helpers (Read-only) =============

export const getCardStatusBadgeClass = (status: ServiceCard['status']) => {
  switch (status) {
    case 'published':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'draft':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
    case 'unpublished':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export function useServiceCardsList(initialFilters?: ServiceCardListParams) {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parseInt(searchParams.get('page') || String(initialFilters?.page ?? 1), 10);
  const status = (searchParams.get('status') as ServiceCardListParams['status']) || initialFilters?.status || 'all';
  const catalogId = searchParams.get('catalogId') || initialFilters?.catalogId || undefined;
  const providerId = searchParams.get('providerId') || initialFilters?.providerId || undefined;

  const params: ServiceCardListParams = {
    page,
    limit: 20,
    status: status === 'all' ? undefined : status,
    catalogId,
    providerId,
  };

  const { data, isLoading, isFetching, refetch, error } = useGetServiceCardsQuery(params);

  const handleFilterChange = useCallback(
    (filters: ServiceCardListParams) => {
      const params = new URLSearchParams();
      if (filters.status && filters.status !== 'all') params.set('status', filters.status);
      if (filters.catalogId) params.set('catalogId', filters.catalogId);
      if (filters.providerId) params.set('providerId', filters.providerId);
      if (filters.page && filters.page > 1) params.set('page', String(filters.page));
      setSearchParams(params, { replace: true });
    },
    [setSearchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const params = new URLSearchParams(searchParams);
      if (newPage > 1) params.set('page', String(newPage));
      else params.delete('page');
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  return {
    cards: data?.cards || [],
    total: data?.total || 0,
    currentPage: data?.page || 1,
    isLoading,
    isFetching,
    refetch,
    error,
    currentFilters: { page, status: status as ServiceCardListParams['status'], catalogId, providerId },
    handleFilterChange,
    handlePageChange,
  };
}

// ============= Service Applications (v3) =============

export const APPLICATION_STATUS_LABELS: Record<ServiceApplicationStatus, string> = {
  draft: 'Draft',
  new: 'New',
  submitted: 'New',
  under_review: 'Under Review',
  action_required: 'Action Required',
  resubmitted_pending_review: 'Resubmitted — Pending Review',
  requirements_incomplete: 'Action Required',
  assessment_pending: 'Assessment Pending',
  assessment_scheduled: 'Assessment Scheduled',
  assessment_in_progress: 'In Assessment',
  passed: 'Passed',
  failed: 'Failed',
  approved: 'Approved',
  rejected: 'Rejected',
  revoked: 'Revoked',
};

export const getApplicationStatusBadgeClass = (status: ServiceApplicationStatus | string) => {
  switch (status) {
    case 'approved':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'passed':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400';
    case 'rejected':
    case 'failed':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'revoked':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400';
    case 'action_required':
    case 'requirements_incomplete':
      return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
    case 'resubmitted_pending_review':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
    case 'assessment_scheduled':
    case 'assessment_in_progress':
    case 'in_assessment':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
    case 'assessment_pending':
    case 'under_review':
      return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400';
    case 'submitted':
    case 'new':
    case 'requested':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export const getApplicationStatusLabel = (status: string) =>
  APPLICATION_STATUS_LABELS[status as ServiceApplicationStatus] ||
  status.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

export const getExamStatusBadgeClass = (status: string) => {
  switch (status) {
    case 'completed':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'confirmed':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400';
    case 'scheduled':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
    case 'cancelled':
    case 'absent':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export const getExamResultBadgeClass = (result: string) => {
  switch (result) {
    case 'passed':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'failed':
    case 'absent':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'pending':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export function useServiceApplicationsList(initialFilters?: ServiceApplicationListParams) {
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parseInt(searchParams.get('appPage') || String(initialFilters?.page ?? 1), 10);
  const status = (searchParams.get('appStatus') as ServiceApplicationListParams['status']) || initialFilters?.status || 'open';
  const docStatus = (searchParams.get('appDocStatus') as ServiceApplicationListParams['docStatus']) || initialFilters?.docStatus || undefined;
  const catalogId = searchParams.get('appCatalogId') || initialFilters?.catalogId || undefined;
  const categoryId = searchParams.get('appCategoryId') || initialFilters?.categoryId || undefined;
  const providerId = searchParams.get('appProviderId') || initialFilters?.providerId || undefined;
  const professionId = searchParams.get('appProfessionId') || initialFilters?.professionId || undefined;
  const assessmentType = (searchParams.get('appAssessmentType') as ServiceApplicationListParams['assessmentType']) || initialFilters?.assessmentType || undefined;
  const assessmentStatus = (searchParams.get('appAssessmentStatus') as ServiceApplicationListParams['assessmentStatus']) || initialFilters?.assessmentStatus || undefined;
  const from = searchParams.get('appFrom') || initialFilters?.from || undefined;
  const to = searchParams.get('appTo') || initialFilters?.to || undefined;
  const sortBy = (searchParams.get('appSortBy') as ServiceApplicationListParams['sortBy']) || initialFilters?.sortBy || undefined;
  const sortOrder = (searchParams.get('appSortOrder') as ServiceApplicationListParams['sortOrder']) || initialFilters?.sortOrder || undefined;
  const q = searchParams.get('appQ') || initialFilters?.q || undefined;

  const params: ServiceApplicationListParams = {
    page,
    limit: 20,
    status,
    docStatus,
    catalogId,
    categoryId,
    providerId,
    professionId,
    assessmentType,
    assessmentStatus,
    from,
    to,
    sortBy,
    sortOrder,
    q,
  };

  const { data, isLoading, isFetching, isError, refetch, error } = useGetServiceApplicationsQuery(params);

  const handleFilterChange = useCallback(
    (filters: ServiceApplicationListParams) => {
      const next = new URLSearchParams(searchParams);
      const keys = ['appPage', 'appStatus', 'appDocStatus', 'appCatalogId', 'appCategoryId', 'appProviderId', 'appProfessionId', 'appAssessmentType', 'appAssessmentStatus', 'appFrom', 'appTo', 'appSortBy', 'appSortOrder', 'appQ'];
      keys.forEach((k) => next.delete(k));
      if (filters.status && filters.status !== 'open') next.set('appStatus', filters.status);
      if (filters.docStatus && filters.docStatus !== 'all') next.set('appDocStatus', filters.docStatus);
      if (filters.catalogId) next.set('appCatalogId', filters.catalogId);
      if (filters.categoryId) next.set('appCategoryId', filters.categoryId);
      if (filters.providerId) next.set('appProviderId', filters.providerId);
      if (filters.professionId) next.set('appProfessionId', filters.professionId);
      if (filters.assessmentType) next.set('appAssessmentType', filters.assessmentType);
      if (filters.assessmentStatus) next.set('appAssessmentStatus', filters.assessmentStatus);
      if (filters.from) next.set('appFrom', filters.from);
      if (filters.to) next.set('appTo', filters.to);
      if (filters.sortBy) next.set('appSortBy', filters.sortBy);
      if (filters.sortOrder) next.set('appSortOrder', filters.sortOrder);
      if (filters.q) next.set('appQ', filters.q);
      if (filters.page && filters.page > 1) next.set('appPage', String(filters.page));
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const next = new URLSearchParams(searchParams);
      if (newPage > 1) next.set('appPage', String(newPage));
      else next.delete('appPage');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  return {
    applications: data?.applications || [],
    summary: data?.summary || null,
    total: data?.total || 0,
    currentPage: data?.page || 1,
    isLoading,
    isFetching,
    isError,
    refetch,
    error,
    currentFilters: params,
    handleFilterChange,
    handlePageChange,
  };
}

export function useServiceApplicationDetail(id: string | null) {
  const { data, isLoading, isFetching, isError, refetch, error } = useGetServiceApplicationQuery(id || '', {
    skip: !id,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    refetchOnReconnect: true,
    pollingInterval: 20000,
    skipPollingIfUnfocused: true,
  });

  return {
    detail: data ?? null,
    isLoading,
    isFetching,
    isError,
    refetch,
    error,
  };
}

export function useServiceApplicationActions() {
  const [requestDocUrl, { isFetching: isFetchingDocUrl }] = useLazyGetServiceApplicationDocumentDownloadUrlQuery();
  const [approveDoc, approveDocState] = useApproveServiceApplicationDocumentMutation();
  const [rejectDoc, rejectDocState] = useRejectServiceApplicationDocumentMutation();
  const [addNote, addNoteState] = useAddServiceApplicationNoteMutation();
  const [startReview, startReviewState] = useStartServiceApplicationReviewMutation();
  const [approveReqs, approveReqsState] = useApproveServiceApplicationRequirementsMutation();
  const [requestInfo, requestInfoState] = useRequestServiceApplicationInfoMutation();
  const [setAssessment, setAssessmentState] = useSetServiceApplicationAssessmentMutation();
  const [schedulePractical, schedulePracticalState] = useScheduleServiceApplicationPracticalMutation();
  const [updatePractical, updatePracticalState] = useUpdateServiceApplicationPracticalMutation();
  const [startPractical, startPracticalState] = useStartServiceApplicationPracticalMutation();
  const [recordResult, recordResultState] = useRecordServiceApplicationPracticalResultMutation();
  const [cancelPractical, cancelPracticalState] = useCancelServiceApplicationPracticalMutation();
  const [reviewReschedule, reviewRescheduleState] = useReviewServiceApplicationRescheduleMutation();
  const [assignOnline, assignOnlineState] = useAssignServiceApplicationOnlineExamMutation();
  const [allowRetake, allowRetakeState] = useAllowServiceApplicationRetakeMutation();
  const [approveApp, approveAppState] = useApproveServiceApplicationMutation();
  const [rejectApp, rejectAppState] = useRejectServiceApplicationMutation();
  const [revokeApp, revokeAppState] = useRevokeServiceApplicationMutation();

  const run = useCallback(
    async <T,>(fn: () => Promise<T>, fallback: string) => {
      try {
        const detail = await fn();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('tabibi:services-updated'));
        return { success: true as const, detail };
      } catch (error: unknown) {
        return wrapError(error, fallback);
      }
    },
    []
  );

  return {
    isLoading:
      approveDocState.isLoading ||
      rejectDocState.isLoading ||
      addNoteState.isLoading ||
      startReviewState.isLoading ||
      approveReqsState.isLoading ||
      requestInfoState.isLoading ||
      setAssessmentState.isLoading ||
      schedulePracticalState.isLoading ||
      updatePracticalState.isLoading ||
      startPracticalState.isLoading ||
      recordResultState.isLoading ||
      cancelPracticalState.isLoading ||
      reviewRescheduleState.isLoading ||
      assignOnlineState.isLoading ||
      allowRetakeState.isLoading ||
      approveAppState.isLoading ||
      rejectAppState.isLoading ||
      revokeAppState.isLoading,
    isFetchingDocUrl,
    requestDocumentDownloadUrl: useCallback(
      async (id: string, docId: string) => {
        try {
          const data = await requestDocUrl({ id, docId }).unwrap();
          return { success: true as const, data };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to get document download URL');
        }
      },
      [requestDocUrl]
    ),
    approveDocument: useCallback(
      (id: string, docId: string) => run(() => approveDoc({ id, docId }).unwrap(), 'Failed to approve document'),
      [approveDoc, run]
    ),
    rejectDocument: useCallback(
      (id: string, docId: string, data: RejectServiceDocumentRequest) =>
        run(() => rejectDoc({ id, docId, data }).unwrap(), 'Failed to reject document'),
      [rejectDoc, run]
    ),
    addInternalNote: useCallback(
      (id: string, data: AddInternalNoteRequest) =>
        run(() => addNote({ id, data }).unwrap(), 'Failed to save internal note'),
      [addNote, run]
    ),
    startReview: useCallback(
      (id: string) => run(() => startReview(id).unwrap(), 'Failed to start review'),
      [startReview, run]
    ),
    approveRequirements: useCallback(
      (id: string, data?: ApproveRequirementsRequest) =>
        run(() => approveReqs({ id, data }).unwrap(), 'Failed to approve requirements'),
      [approveReqs, run]
    ),
    requestInfo: useCallback(
      (id: string, data: RequestInfoRequest) =>
        run(() => requestInfo({ id, data }).unwrap(), 'Failed to request information'),
      [requestInfo, run]
    ),
    setAssessment: useCallback(
      (id: string, data: SetAssessmentRequest) =>
        run(() => setAssessment({ id, data }).unwrap(), 'Failed to update assessment method'),
      [setAssessment, run]
    ),
    schedulePractical: useCallback(
      (id: string, data: SchedulePracticalRequest) =>
        run(() => schedulePractical({ id, data }).unwrap(), 'Failed to schedule practical exam'),
      [schedulePractical, run]
    ),
    updatePractical: useCallback(
      (id: string, examId: string, data: SchedulePracticalRequest) =>
        run(() => updatePractical({ id, examId, data }).unwrap(), 'Failed to update practical exam'),
      [updatePractical, run]
    ),
    startPractical: useCallback(
      (id: string, examId: string) =>
        run(() => startPractical({ id, examId }).unwrap(), 'Failed to start practical exam'),
      [startPractical, run]
    ),
    recordPracticalResult: useCallback(
      (id: string, examId: string, data: RecordPracticalResultRequest) =>
        run(() => recordResult({ id, examId, data }).unwrap(), 'Failed to record practical result'),
      [recordResult, run]
    ),
    cancelPractical: useCallback(
      (id: string, examId: string) =>
        run(() => cancelPractical({ id, examId }).unwrap(), 'Failed to cancel practical exam'),
      [cancelPractical, run]
    ),
    reviewReschedule: useCallback(
      (id: string, examId: string, data: ReviewRescheduleRequest) =>
        run(() => reviewReschedule({ id, examId, data }).unwrap(), 'Failed to review reschedule request'),
      [reviewReschedule, run]
    ),
    assignOnlineExam: useCallback(
      (id: string, data: AssignOnlineExamRequest) =>
        run(() => assignOnline({ id, data }).unwrap(), 'Failed to assign online exam'),
      [assignOnline, run]
    ),
    allowRetake: useCallback(
      (id: string, data: AllowRetakeRequest) =>
        run(() => allowRetake({ id, data }).unwrap(), 'Failed to allow retake'),
      [allowRetake, run]
    ),
    approveApplication: useCallback(
      (id: string) => run(() => approveApp(id).unwrap(), 'Failed to approve application'),
      [approveApp, run]
    ),
    rejectApplication: useCallback(
      (id: string, data: RejectApplicationRequest) =>
        run(() => rejectApp({ id, data }).unwrap(), 'Failed to reject application'),
      [rejectApp, run]
    ),
    revokeApplication: useCallback(
      (id: string, data: RevokeApplicationRequest) =>
        run(() => revokeApp({ id, data }).unwrap(), 'Failed to revoke service access'),
      [revokeApp, run]
    ),
  };
}

// ============= Online Exams & Attempts Hooks (v3) =============

export function useOnlineExamDetail(id: string | null) {
  const { data, isLoading, isFetching, isError, refetch, error } = useGetOnlineExamQuery(id || '', {
    skip: !id,
  });
  return { exam: data ?? null, isLoading, isFetching, isError, refetch, error };
}

export function useOnlineExamActions() {
  const [createExam, createState] = useCreateOnlineExamMutation();
  const [updateExam, updateState] = useUpdateOnlineExamMutation();
  const [publishExam, publishState] = usePublishOnlineExamMutation();
  const [archiveExam, archiveState] = useArchiveOnlineExamMutation();

  return {
    isLoading: createState.isLoading || updateState.isLoading || publishState.isLoading || archiveState.isLoading,
    createExam: useCallback(
      async (data: OnlineExamWriteRequest) => {
        try {
          return { success: true as const, exam: await createExam(data).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to create online exam');
        }
      },
      [createExam]
    ),
    updateExam: useCallback(
      async (id: string, data: OnlineExamUpdateRequest) => {
        try {
          return { success: true as const, exam: await updateExam({ id, data }).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to update online exam');
        }
      },
      [updateExam]
    ),
    publishExam: useCallback(
      async (id: string) => {
        try {
          return { success: true as const, exam: await publishExam(id).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to publish online exam');
        }
      },
      [publishExam]
    ),
    archiveExam: useCallback(
      async (id: string) => {
        try {
          return { success: true as const, exam: await archiveExam(id).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to archive online exam');
        }
      },
      [archiveExam]
    ),
  };
}

export function useExamAttemptsList(params?: ExamAttemptListParams) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetExamAttemptsQuery(params);
  return {
    attempts: data?.attempts ?? [],
    summary: data?.summary ?? null,
    total: data?.total ?? 0,
    currentPage: data?.page ?? 1,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}

export function useExamAttemptDetail(attemptId: string | null) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetExamAttemptQuery(attemptId || '', {
    skip: !attemptId,
  });
  return { attempt: data ?? null, isLoading, isFetching, isError, error, refetch };
}

export function useExamAttemptActions() {
  const [gradeAttempt, gradeState] = useGradeExamAttemptMutation();
  const [releaseAttempt, releaseState] = useReleaseExamAttemptMutation();
  return {
    isLoading: gradeState.isLoading || releaseState.isLoading,
    gradeAttempt: useCallback(
      async (attemptId: string, data: GradeAttemptRequest) => {
        try {
          return { success: true as const, attempt: await gradeAttempt({ attemptId, data }).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to submit grades');
        }
      },
      [gradeAttempt]
    ),
    releaseAttempt: useCallback(
      async (attemptId: string) => {
        try {
          return { success: true as const, attempt: await releaseAttempt(attemptId).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to release exam result');
        }
      },
      [releaseAttempt]
    ),
  };
}

export function useQuestionBank(params?: import('../types').QuestionBankListParams) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetQuestionBankQuery(params);
  return {
    questions: data?.questions ?? [],
    total: data?.total ?? 0,
    currentPage: data?.page ?? 1,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}

export function useQuestionBankActions() {
  const [createEntry, createState] = useCreateQuestionBankEntryMutation();
  const [updateEntry, updateState] = useUpdateQuestionBankEntryMutation();
  const [archiveEntry, archiveState] = useArchiveQuestionBankEntryMutation();
  return {
    isLoading: createState.isLoading || updateState.isLoading || archiveState.isLoading,
    createQuestion: useCallback(
      async (data: import('../types').QuestionBankWriteRequest) => {
        try {
          return { success: true as const, question: await createEntry(data).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to add question to bank');
        }
      },
      [createEntry]
    ),
    updateQuestion: useCallback(
      async (questionId: string, data: Partial<import('../types').QuestionBankWriteRequest>) => {
        try {
          return { success: true as const, question: await updateEntry({ questionId, data }).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to update question bank entry');
        }
      },
      [updateEntry]
    ),
    archiveQuestion: useCallback(
      async (questionId: string) => {
        try {
          return { success: true as const, question: await archiveEntry(questionId).unwrap() };
        } catch (error: unknown) {
          return wrapError(error, 'Failed to archive question');
        }
      },
      [archiveEntry]
    ),
  };
}