import { addDays, cairoLocalInstant, dayKey } from '../../provider/lib/schedule.mjs';

// Visit times a patient can pick for a direct request, in Egypt time. The backend checks the same rules:
// at least two hours ahead and inside the provider's weekly working hours.
export const MIN_LEAD_MS = 2 * 60 * 60 * 1000;
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DEFAULT_HOURS = [[8 * 60, 22 * 60]];

const pad = (value) => String(value).padStart(2, '0');
const toMinutes = (hhmm) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/** Weekday name of an Egypt calendar date ("2026-12-08" → "tuesday"). */
export function weekdayOf(dateKey) {
  const [year, month, day] = String(dateKey).split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

function rangesFor(dateKey, availability) {
  const slots = (availability ?? []).filter((slot) => slot?.day && toMinutes(slot.startTime) !== null && toMinutes(slot.endTime) !== null);
  if (!slots.length) return DEFAULT_HOURS; // no weekly hours set: the provider takes requests all day
  const day = weekdayOf(dateKey);
  return slots
    .filter((slot) => slot.day === day)
    .map((slot) => [toMinutes(slot.startTime), toMinutes(slot.endTime)])
    .filter(([from, to]) => to > from);
}

/** Start times (every `step` minutes) on one date that fall inside the hours and are 2+ hours from now. */
export function slotsFor(dateKey, availability, { now = Date.now(), step = 30 } = {}) {
  const found = new Map();
  for (const [from, to] of rangesFor(dateKey, availability)) {
    for (let minutes = Math.ceil(from / step) * step; minutes < to; minutes += step) {
      const time = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
      const iso = cairoLocalInstant(dateKey, time);
      if (iso && Date.parse(iso) >= now + MIN_LEAD_MS) found.set(time, { time, iso });
    }
  }
  return [...found.values()].sort((a, b) => a.time.localeCompare(b.time));
}

/** The next `days` Egypt dates on which at least one time can be picked. */
export function bookableDays(availability, { now = Date.now(), days = 14 } = {}) {
  const today = dayKey(new Date(now));
  return Array.from({ length: days }, (_, index) => addDays(today, index)).filter((key) => slotsFor(key, availability, { now }).length > 0);
}

/** Governorates the request may use: the service coverage and, for a direct request, the provider's too. */
export function allowedGovernorates(all, { service, provider } = {}) {
  const norm = (value) => String(value ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');
  const limits = [service?.coverageGovernorates, provider?.coverage].filter((list) => Array.isArray(list) && list.length).map((list) => new Set(list.map(norm)));
  return all.filter((item) => limits.every((set) => set.has(norm(item.value))));
}
