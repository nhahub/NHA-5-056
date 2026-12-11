'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { providerKeys } from '../api/query-keys';
import { providerApi } from '../api/provider-api';
import { deriveAccountState } from '../lib/account-state';
import { computeSetupProgress } from '../lib/setup-progress';
import { useApplicationStatus } from './useApplication';
import { useRequirements } from './useDocuments';
import { useProviderProfile } from './useProviderProfile';


/**
 * One place that answers "where does this provider stand?" for the banner, the inbox and the nav.
 * Queries are shared through the TanStack cache, so calling this in several components is cheap.
 */
export function useProviderStatus() {
  const profileQuery = useProviderProfile();
  const profile = profileQuery.data?.profile ?? null;
  const hasProfile = Boolean(profile);

  const requirementsQuery = useRequirements(hasProfile);
  const applicationQuery = useApplicationStatus(hasProfile);
  const verificationQuery = useQuery({ queryKey: providerKeys.verification(), queryFn: providerApi.verification, enabled: hasProfile, refetchInterval: hasProfile ? 60_000 : false });

  const requirements = useMemo(() => requirementsQuery.data ?? [], [requirementsQuery.data]);
  const application = applicationQuery.data?.application ?? null;
  const verification = verificationQuery.data;
  const approvedServiceCount = verification?.services?.approved ?? 0;

  const progress = useMemo(
    () => computeSetupProgress({ profile, requirements, application }),
    [profile, requirements, application],
  );
  const account = useMemo(
    () =>
      deriveAccountState({
        profile,
        progress,
        application,
        publishedServices: verification?.services?.approved ?? 0,
        inProgressServices: verification?.services?.inProgress ?? 0,
        interviewPassed: Boolean(verification?.interview?.passed),
      }),
    [profile, progress, application, verification],
  );

  const isLoading =
    profileQuery.isPending ||
    (hasProfile && (requirementsQuery.isPending || applicationQuery.isPending)) ||
    (hasProfile && verificationQuery.isPending);

  const failed = [profileQuery, ...(hasProfile ? [requirementsQuery, applicationQuery, verificationQuery] : [])].find(q => q.isError);
  return {
    isLoading: !failed && isLoading,
    isError: Boolean(failed),
    error: failed?.error,
    refetch: () => Promise.all([profileQuery.refetch(), ...(hasProfile ? [requirementsQuery.refetch(), applicationQuery.refetch(), verificationQuery.refetch()] : [])]),
    verification,
    phone: profileQuery.data?.phone ?? null,
    email: profileQuery.data?.email ?? null,
    profile,
    requirements,
    application,
    approvedServiceCount,
    progress,
    account,
  };
}
