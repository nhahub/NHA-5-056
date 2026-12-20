'use client';

import { useDirectRequests } from '@/features/booking/hooks/useDirectRequests';
import { REQUEST_STATUS } from '../constants/statuses';
import { useProviderProfile } from './useProviderProfile';
import { useMyRequests } from './useRequests';

/** What the navigation needs: is the account approved, and how many requests wait for an answer (direct + bookings). */
export function useNavState() {
  const { data } = useProviderProfile();
  const profile = data?.profile ?? null;
  const approved = Boolean(profile?.isApproved);
  const requests = useMyRequests(approved);
  const direct = useDirectRequests({ scope: 'open', page: 1, limit: 20 }, approved);
  const waitingBookings = (requests.data ?? []).filter((item) => item.status === REQUEST_STATUS.PENDING).length;
  const pending = approved ? waitingBookings + (direct.data?.counts?.awaiting ?? 0) : 0;
  return { profile, email: data?.email ?? null, approved, pending };
}
