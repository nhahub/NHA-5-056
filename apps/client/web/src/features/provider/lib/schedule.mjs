const DAY = 86400000;
const cairo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' });
export function dayKey(value) {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const parts = Object.fromEntries(cairo.formatToParts(date).map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function addDays(key, offset) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + offset * DAY).toISOString().slice(0,10);
}
export function rangeDays(start) { return Array.from({ length: 30 }, (_, index) => addDays(start, index)); }
export const confirmedStatuses = new Set(['confirmed','upcoming','provider_on_the_way','arrived','in_progress']);
export const bookingStatuses = new Set([...confirmedStatuses,'pending_provider','pending_payment','completed','provider_rejected','cancelled']);
export function matchesBooking(booking, filter, today) {
  if (!bookingStatuses.has(booking.status)) return false;
  if (filter === 'requests') return false;
  if (filter === 'pending') return ['pending_provider','pending_payment'].includes(booking.status);
  if (filter === 'upcoming') return ['confirmed','upcoming'].includes(booking.status) && dayKey(booking.scheduledAt) >= today;
  if (filter === 'completed') return booking.status === 'completed';
  if (filter === 'cancelled') return ['cancelled','provider_rejected'].includes(booking.status);
  if (filter === 'confirmed') return confirmedStatuses.has(booking.status);
  return true;
}
export function matchesRequest(filter) { return ['all','requests','pending'].includes(filter); }
export function groupSchedule(days, requests, bookings, filter, today) {
  const groups = Object.fromEntries(days.map(day => [day, { requests: [], bookings: [] }]));
  if (matchesRequest(filter)) for (const request of requests) groups[dayKey(request.preferredTime?.from)]?.requests.push(request);
  for (const booking of bookings) if (matchesBooking(booking, filter, today)) groups[dayKey(booking.scheduledAt)]?.bookings.push(booking);
  for (const group of Object.values(groups)) {
    group.requests.sort((a,b) => new Date(a.preferredTime.from) - new Date(b.preferredTime.from));
    group.bookings.sort((a,b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
  }
  return groups;
}
// Read only pages in the requested date range, not the entire booking history. A failed page fails the whole query.
export async function collectPages(fetchPage, field, signal) {
  const items = new Map();
  let page = 1;
  while (true) {
    signal?.throwIfAborted();
    const result = await fetchPage(page);
    const rows = result?.[field];
    const pages = result?.pagination?.pages;
    if (!Array.isArray(rows) || !Number.isInteger(pages) || pages < 0) throw new Error('INVALID_SCHEDULE_RESPONSE');
    for (const row of rows) {
      const id = row.id ?? row._id;
      if (!id) throw new Error('INVALID_SCHEDULE_RESPONSE');
      items.set(String(id), row);
    }
    if (page >= pages) break;
    page++;
  }
  return [...items.values()];
}

const cairoClock = new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Cairo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function cairoLocalFields(value) {
  const date = dayKey(value);
  return date ? {date,time:cairoClock.format(new Date(value))} : {date:'',time:''};
}
// Egypt's modern UTC offsets are +02 and +03. Reject missing/ambiguous wall times instead of shifting an appointment.
export function cairoLocalInstant(date,time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const ms = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(ms)) return null;
  const matches = [2,3].map(offset=>new Date(ms-offset*3600000)).filter(value=>{
    const fields = cairoLocalFields(value);return fields.date===date && fields.time===time;
  });
  return matches.length===1 ? matches[0].toISOString() : null;
}
