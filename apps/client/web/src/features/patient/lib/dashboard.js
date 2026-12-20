import { BOOKING_STATUS, REQUEST_STATUS, UPCOMING_BOOKING_STATUSES } from '../constants/statuses';

const time = (value) => {
  const ms = Date.parse(value ?? '');
  return Number.isNaN(ms) ? 0 : ms;
};

const openOnly = (requests = []) => requests.filter((item) => item.status === REQUEST_STATUS.OPEN);

/** Card 1: requests still waiting for the patient to choose an offer. */
export const countOpenRequests = (requests = []) => openOnly(requests).length;

/** Card 2: offers waiting on the open requests (availableOffersCount is the server-calculated selectable count). */
export const countNewOffers = (requests = []) => openOnly(requests).reduce((sum, item) => sum + (item.availableOffersCount ?? item.offersCount), 0);

/** Card 3: confirmed visits that have not happened yet, soonest first. `now` comes from useNow(). */
export function upcomingVisits(bookings = [], now) {
  return bookings
    .filter((item) => UPCOMING_BOOKING_STATUSES.has(item.status) && time(item.scheduledAt) >= now)
    .sort((a, b) => time(a.scheduledAt) - time(b.scheduledAt));
}

/** Previous visits: completed bookings, newest first. */
export function previousVisits(bookings = [], limit = 4) {
  return bookings
    .filter((item) => item.status === BOOKING_STATUS.COMPLETED)
    .sort((a, b) => time(b.scheduledAt) - time(a.scheduledAt))
    .slice(0, limit);
}

/** Recent activity: the newest notifications. */
export function recentActivity(notifications = [], limit = 5) {
  return [...notifications].sort((a, b) => time(b.createdAt) - time(a.createdAt)).slice(0, limit);
}

/** Picks an icon for a notification from its type and the thing it points at. */
export function activityKind(item) {
  const key = `${item?.type ?? ''} ${item?.referenceType ?? ''}`.toLowerCase();
  if (/way|arriv/.test(key)) return 'onway';
  if (/offer/.test(key)) return 'offer';
  if (/book|visit/.test(key)) return 'booking';
  if (/request/.test(key)) return 'request';
  return 'general';
}
