import type { PatientEvidenceSlot } from '../types';
/**
 * src/features/patients/hooks/usePatients.ts
 * ------------------------------------------------------------------
 * Custom hooks for patients with URL-synced filters, status helpers, and action hooks.
 */

import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useAccess } from '@/hooks/useAccess';
import { queryErrorMessage } from '@/lib/queryError';
import {
  useGetPatientsQuery,
  useGetPatientQuery,
  useGetVerificationsQuery,
  useGetVerificationQuery,
  useApproveVerificationMutation,
  useRejectVerificationMutation,
} from '../api/endpoints';
import type {
  PatientListParams,
  PatientListItem,
  PatientDetail,
  PatientIdentityStatus,
  PatientVerificationListParams,
  PatientVerificationListItem,
  VerificationActionResult,
} from '../types';

export type { PatientListParams, PatientListItem, PatientDetail, PatientIdentityStatus, PatientVerificationListParams, PatientVerificationListItem, VerificationActionResult };

const parsePage = (value: string | null) => {
  const page = Number.parseInt(value || '1', 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

export function useDebouncedSearch(
  onSearch: (value: string) => void,
  delay = 300,
  resetKey?: string,
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSearchRef = useRef(onSearch);

  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, [resetKey]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return useCallback((value: string) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onSearchRef.current(value.trim()), delay);
  }, [delay]);
}

// Status badge styling helpers
export const getIdentityStatusBadgeClass = (status: PatientIdentityStatus) => {
  switch (status) {
    case 'verified':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'pending':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    case 'rejected':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    case 'none':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export const getVerificationStatusBadgeClass = (status: 'pending' | 'verified' | 'rejected') => {
  switch (status) {
    case 'verified':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
    case 'pending':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
    case 'rejected':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400';
  }
};

export const getGenderLabel = (gender: PatientListItem['gender']) => {
  switch (gender) {
    case 'male':
      return 'Male';
    case 'female':
      return 'Female';
    case 'other':
      return 'Other';
    default:
      return '—';
  }
};

// Patients list hook with URL-synced filters
export function usePatientsList(initialFilters?: PatientListParams) {
  const { hasPermission } = useAccess();
  const canView = hasPermission('patients');
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePage(searchParams.get('patientPage') ?? searchParams.get('page'));
  const statusParam = searchParams.get('identityStatus');
  const identityStatus: PatientIdentityStatus | 'all' =
    statusParam === 'none' || statusParam === 'pending' || statusParam === 'verified' || statusParam === 'rejected'
      ? statusParam
      : 'all';
  const search = searchParams.get('patientSearch')?.trim() || '';

  const params: PatientListParams = {
    page,
    limit: 20,
    identityStatus: identityStatus === 'all' ? undefined : identityStatus,
    search: search || undefined,
    ...initialFilters,
  };

  const { currentData, isLoading, isFetching, refetch, error } = useGetPatientsQuery(params, {
    skip: !canView,
  });

  const handleFilterChange = useCallback(
    (filters: PatientListParams) => {
      const next = new URLSearchParams(searchParams);
      if (filters.identityStatus && filters.identityStatus !== 'all') next.set('identityStatus', filters.identityStatus);
      else next.delete('identityStatus');
      const nextSearch = filters.search?.trim() || '';
      if (nextSearch) next.set('patientSearch', nextSearch);
      else next.delete('patientSearch');
      next.delete('patientPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set('patientSearch', value);
      else next.delete('patientSearch');
      next.delete('patientPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const next = new URLSearchParams(searchParams);
      if (newPage > 1) next.set('patientPage', String(newPage));
      else next.delete('patientPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  return {
    patients: canView ? currentData?.patients || [] : [],
    total: canView ? currentData?.total || 0 : 0,
    currentPage: currentData?.page || page,
    isLoading: (isLoading || (isFetching && !currentData)) && canView,
    isFetching: isFetching && canView,
    refetch,
    error,
    currentFilters: { page, identityStatus, search },
    handleFilterChange,
    handleSearchChange,
    handlePageChange,
  };
}

// Patient detail hook
export function usePatientDetail(id: string | null) {
  const { currentData, isLoading, isFetching, refetch, error } = useGetPatientQuery(id || '', {
    skip: !id,
  });

  return {
    patient: currentData?.patient || null,
    isLoading: isLoading || (isFetching && !currentData),
    isFetching,
    refetch,
    error,
  };
}

// Verifications list hook with URL-synced filters
export function useVerificationsList(initialFilters?: PatientVerificationListParams) {
  const { hasPermission } = useAccess();
  const canView = hasPermission('patients');
  const [searchParams, setSearchParams] = useSearchParams();

  const page = parsePage(searchParams.get('verificationPage') ?? searchParams.get('page'));
  const statusParam = searchParams.get('status');
  const status: PatientVerificationListParams['status'] =
    statusParam === 'pending' || statusParam === 'verified' || statusParam === 'rejected' ? statusParam : 'all';
  const search = searchParams.get('verificationSearch')?.trim() || '';

  const params: PatientVerificationListParams = {
    page,
    limit: 20,
    status,
    search: search || undefined,
    ...initialFilters,
  };

  const { currentData, isLoading, isFetching, refetch, error } = useGetVerificationsQuery(params, {
    skip: !canView,
  });

  const handleFilterChange = useCallback(
    (filters: PatientVerificationListParams) => {
      const next = new URLSearchParams(searchParams);
      if (filters.status) next.set('status', filters.status);
      else next.delete('status');
      const nextSearch = filters.search?.trim() || '';
      if (nextSearch) next.set('verificationSearch', nextSearch);
      else next.delete('verificationSearch');
      next.delete('verificationPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set('verificationSearch', value);
      else next.delete('verificationSearch');
      next.delete('verificationPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const next = new URLSearchParams(searchParams);
      if (newPage > 1) next.set('verificationPage', String(newPage));
      else next.delete('verificationPage');
      next.delete('page');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  return {
    verifications: canView ? currentData?.verifications || [] : [],
    total: canView ? currentData?.total || 0 : 0,
    currentPage: currentData?.page || page,
    isLoading: (isLoading || (isFetching && !currentData)) && canView,
    isFetching: isFetching && canView,
    refetch,
    error,
    currentFilters: { page, status, search },
    handleFilterChange,
    handleSearchChange,
    handlePageChange,
  };
}

// Verification detail hook
export function useVerificationDetail(id: string | null) {
  const { currentData, isLoading, isFetching, refetch, error } = useGetVerificationQuery(id || '', {
    skip: !id,
  });

  return {
    detail: currentData ?? null,
    verification: currentData?.verification ?? null,
    patient: currentData?.patient ?? null,
    user: currentData?.user ?? null,
    history: currentData?.history ?? [],
    isLoading: isLoading || (isFetching && !currentData),
    isFetching,
    refetch,
    error,
  };
}

// Verification actions hooks
export function useVerificationActions() {
  const [approveVerification] = useApproveVerificationMutation();
  const [rejectVerification] = useRejectVerificationMutation();

  const handleApprove = useCallback(
    async (id: string): Promise<VerificationActionResult> => {
      try {
        await approveVerification(id).unwrap();
        return { success: true };
      } catch (error: unknown) {
        return { success: false, error: queryErrorMessage(error, 'Failed to approve verification') };
      }
    },
    [approveVerification]
  );

  const handleReject = useCallback(
    async (id: string, rejectionReason: string, keepSlots?: PatientEvidenceSlot[]): Promise<VerificationActionResult> => {
      try {
        await rejectVerification({ id, data: { rejectionReason, ...(keepSlots?.length ? {keepSlots} : {}) } }).unwrap();
        return { success: true };
      } catch (error: unknown) {
        return { success: false, error: queryErrorMessage(error, 'Failed to reject verification') };
      }
    },
    [rejectVerification]
  );

  return {
    approveVerification: handleApprove,
    rejectVerification: handleReject,
  };
}