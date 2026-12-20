'use client';

// Live visit helpers shared by the patient and provider screens.
// Times come from the server (elapsedSeconds measured there) and are advanced with this device's own
// clock from the moment they arrived, so a phone set to the wrong time never shows a wrong timer.

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bookingApi } from '../api/booking-api';

export const RUNNING_VISIT = 'in_progress';

export const visitStatusKey = (role, bookingId) => (role === 'provider'
  ? ['provider', 'requests', bookingId, 'visit-status']
  : ['booking', 'patient', 'detail', bookingId, 'visit-status']);

/** Polls the small visit-status read while `interval` is set and the tab is visible. */
export function useVisitStatus(role, bookingId, { enabled = true, interval = false } = {}) {
  return useQuery({
    queryKey: visitStatusKey(role, bookingId),
    queryFn: ({ signal }) => bookingApi.visitStatus(role, bookingId, signal),
    enabled: Boolean(bookingId) && enabled,
    refetchInterval: enabled ? interval : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: 1,
  });
}

/** Seconds since the visit started: server value + local time passed since it was read. */
export function useLiveSeconds(baseSeconds, baseAt, running) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [running, baseAt]);
  if (typeof baseSeconds !== 'number' || !Number.isFinite(baseSeconds)) return null;
  if (!running || !baseAt) return baseSeconds;
  return baseSeconds + Math.max(0, Math.floor((now - baseAt) / 1000));
}

/** Fallback when no status read exists yet: from the booking times, using this device's clock. */
export function secondsBetween(start, end, now = Date.now()) {
  const startMs = Date.parse(start);
  const endMs = end ? Date.parse(end) : now;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return null;
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
}

export function formatDuration(seconds) {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '—';
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
}

export function formatCountdown(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/**
 * Message key for a visit API error. Both screens keep the same keys under their own namespace
 * (provider.visits.errors.* and common.booking.visitLifecycle.errors.*).
 */
export function visitErrorKey(error) {
  if (!error) return null;
  if (error.status === 0 || error.code === 'NETWORK_ERROR') return 'network';
  switch (error.code) {
    case 'VISIT_CHALLENGE_EXPIRED': return 'expired';
    case 'VISIT_CHALLENGE_MISSING': return 'missing';
    case 'VISIT_CHALLENGE_EXHAUSTED': return 'exhausted';
    case 'VISIT_CHALLENGE_CHANGED': return 'replaced';
    case 'VISIT_CREDENTIAL_INVALID': return 'invalid';
    case 'VISIT_VERIFICATION_RATE_LIMITED': return 'rateLimited';
    case 'ACTIVE_VISIT_EXISTS': return activeVisitScope(error) === 'provider' ? 'providerBusy' : 'patientBusy';
    case 'VISIT_START_NOT_ALLOWED': return 'notReady';
    case 'PAYMENT_REQUIRED': return 'payment';
    case 'COMPLETION_NOT_ALLOWED': return 'completionChanged';
    case 'VISIT_START_VERIFICATION_REQUIRED': return 'startNotVerified';
    default: return error.status === 429 ? 'rateLimited' : null;
  }
}

const publicDetails = (error) => {
  const details = error?.details?.details;
  return details && typeof details === 'object' ? details : null;
};

export const activeVisitScope = (error) => publicDetails(error)?.scope ?? null;
export const activeVisitBookingId = (error) => {
  const value = publicDetails(error)?.activeBookingId;
  return typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value) ? value : null;
};
export const remainingAttempts = (error) => {
  const value = publicDetails(error)?.remainingAttempts;
  return Number.isInteger(value) && value >= 0 ? value : null;
};
export const retryMinutes = (error) => {
  const seconds = Number(error?.retryAfter);
  return Number.isFinite(seconds) && seconds > 0 ? Math.max(1, Math.ceil(seconds / 60)) : null;
};
