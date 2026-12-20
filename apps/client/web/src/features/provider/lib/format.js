/** Egypt is one time zone; format every date there so the server and the browser agree. */
export const TIME_ZONE = 'Africa/Cairo';

/** Arabic text with Western digits (01:30, 350 ج.م.), as Egyptian apps usually show them. */
export function intlLocale(locale) {
  return locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG';
}

function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatMoney(amount, locale, currency = 'EGP') {
  const value = Number(amount);
  if (amount === null || amount === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat(intlLocale(locale), { style: 'currency', currency, maximumFractionDigits: 0 }).format(value);
}

export function formatNumber(value, locale, options) {
  const number = Number(value);
  if (value === null || value === undefined || Number.isNaN(number)) return '—';
  return new Intl.NumberFormat(intlLocale(locale), options).format(number);
}

export function formatDate(value, locale, options = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const date = toDate(value);
  return date ? new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, ...options }).format(date) : '—';
}

export function formatTime(value, locale) {
  const date = toDate(value);
  return date
    ? new Intl.DateTimeFormat(intlLocale(locale), { timeZone: TIME_ZONE, hour: 'numeric', minute: '2-digit' }).format(date)
    : '—';
}

/** "14:30" → "2:30 م" */
export function formatClock(hhmm, locale) {
  if (!/^\d{2}:\d{2}$/.test(hhmm ?? '')) return hhmm ?? '';
  const [hours, minutes] = hhmm.split(':').map(Number);
  const date = new Date(Date.UTC(2026, 0, 1, hours, minutes));
  return new Intl.DateTimeFormat(intlLocale(locale), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(date);
}

/** Calendar day in Cairo as "YYYY-MM-DD", for grouping visits into today / upcoming / past. */
export function cairoDayKey(value) {
  const date = toDate(value);
  if (!date) return null;
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    date,
  );
}

/** Whole days between two moments, counted on the Cairo calendar (0 = same day, 1 = tomorrow). */
export function daysFromToday(value, now) {
  const day = cairoDayKey(value);
  const today = cairoDayKey(now);
  if (!day || !today) return null;
  return Math.round((Date.parse(day) - Date.parse(today)) / 86_400_000);
}

/** Hour of the day in Cairo (0–23). */
export function cairoHour(value) {
  const date = toDate(value);
  if (!date) return null;
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' }).format(date));
}

export function ageFrom(dateOfBirth, now) {
  const birth = toDate(dateOfBirth);
  if (!birth || !now) return null;
  const today = new Date(now);
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

// Arabic first names that need the next word: "أم أحمد", "أبو علي", "عبد الله".
const COMPOUND_PREFIX = /^(أم|ام|أبو|ابو|عبد)$/;

/** "أم أحمد عبد الله" → "أم أحمد"; "Sara Ibrahim" → "Sara". */
export function firstName(fullName) {
  const words = fullName?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (!words.length) return '';
  return COMPOUND_PREFIX.test(words[0]) && words[1] ? `${words[0]} ${words[1]}` : words[0];
}

export function initials(fullName) {
  const words = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  const chars = value => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)].map(x => x.segment);
  return (words.length > 1 ? words.slice(0, 2).map(word => chars(word)[0]).join('') : chars(words[0] || '').slice(0, 2).join('')).toUpperCase();
}
