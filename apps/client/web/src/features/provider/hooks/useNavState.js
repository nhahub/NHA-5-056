'use client';

import { REQUEST_STATUS } from '../constants/statuses';
import { useProviderProfile } from './useProviderProfile';
import { useMyRequests } from './useRequests';

/** What the navigation needs: is the account approved, and how many requests wait for an answer. */
export function useNavState() {
  const { data } = useProviderProfile();
  const profile = data?.profile ?? null;
  const approved = Boolean(profile?.isApproved);
  const requests = useMyRequests(approved);
  const pending = approved ? (requests.data ?? []).filter((item) => item.status === REQUEST_STATUS.PENDING).length : 0;
  return { profile, email: data?.email ?? null, approved, pending };
}
