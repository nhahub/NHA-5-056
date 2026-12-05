import { REQUEST_STATUS, UPCOMING_STATUSES } from '../constants/statuses';
import { cairoDayKey } from './format';

const byTimeAsc = (a, b) => new Date(a.scheduledAt ?? 0) - new Date(b.scheduledAt ?? 0);
const byTimeDesc = (a, b) => byTimeAsc(b, a);

/** Pending requests waiting for the provider's answer, soonest first. */
export function pendingRequests(requests = []) {
  return requests.filter((item) => item.status === REQUEST_STATUS.PENDING).sort(byTimeAsc);
}

/**
 * Splits visits for the visits page. `now` comes from useNow() so render stays pure.
 * today: accepted/confirmed/in progress today · upcoming: later days · past: finished or closed.
 */
export function groupVisits(requests = [], now) {
  const todayKey = cairoDayKey(now);
  const today = [];
  const upcoming = [];
  const past = [];

  for (const item of requests) {
    if (item.status === REQUEST_STATUS.PENDING) continue;
    const isOpen = UPCOMING_STATUSES.has(item.status) || item.status === REQUEST_STATUS.IN_PROGRESS;
    const dayKey = cairoDayKey(item.scheduledAt);
    if (!isOpen) past.push(item);
    else if (item.status === REQUEST_STATUS.IN_PROGRESS || (todayKey && dayKey === todayKey)) today.push(item);
    else if (todayKey && dayKey && dayKey < todayKey) past.push(item);
    else upcoming.push(item);
  }

  return { today: today.sort(byTimeAsc), upcoming: upcoming.sort(byTimeAsc), past: past.sort(byTimeDesc) };
}

/** The next visit to show on the home page: one in progress, else the soonest accepted one. */
export function nextVisit(requests = []) {
  const active = requests.find((item) => item.status === REQUEST_STATUS.IN_PROGRESS);
  if (active) return active;
  return requests.filter((item) => UPCOMING_STATUSES.has(item.status)).sort(byTimeAsc)[0] ?? null;
}

export function completedCount(requests = []) {
  return requests.filter((item) => item.status === REQUEST_STATUS.COMPLETED).length;
}

export function mapsLink(location) {
  const text = [location?.address, location?.city, location?.governorate, 'Egypt'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
}
