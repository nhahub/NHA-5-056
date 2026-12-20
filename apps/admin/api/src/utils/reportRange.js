// Date ranges in EGYPT dates (Africa/Cairo), for the reports and the bookings filter. Dates are 'YYYY-MM-DD'.
// A Cairo date becomes the UTC instant of its midnight with Intl and the ICU time-zone rules (no package, never a
// fixed +2 hours: Egypt uses summer time in some years). Example: 2026-11-24 00:00 in Cairo is 2026-11-23T22:00:00Z.
//   readRange(query, { groupBy: true })  ->  { from, to, start, end, days, groupBy }   or a 400 AppError
// from is inclusive; to is inclusive of that whole day, so end (exclusive) is the midnight of the next day.

const AppError = require('./appError');

const ZONE = 'Africa/Cairo';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});
const ymdFormat = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

// Minutes Cairo is ahead of UTC at this instant
const offsetMinutes = (date) => {
  const p = parts.formatToParts(date);
  const get = (type) => Number(p.find((x) => x.type === type).value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
};

// A real calendar date written YYYY-MM-DD (2026-02-30 is not one)
const isDate = (value) => {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

// The UTC instant of 00:00 in Cairo on that date (checked twice, so a summer-time change that day is right too)
const cairoMidnight = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - offsetMinutes(new Date(guess)) * 60000;
  t = guess - offsetMinutes(new Date(t)) * 60000;
  return new Date(t);
};

// Today in Cairo, and plain calendar arithmetic on YYYY-MM-DD
const cairoDate = (date = new Date()) => ymdFormat.format(date);
const addDays = (ymd, n) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const daysBetween = (fromYmd, toYmd) => Math.round((Date.parse(`${toYmd}T00:00:00Z`) - Date.parse(`${fromYmd}T00:00:00Z`)) / DAY_MS);

// Every period of the range, for series without gaps: days 'YYYY-MM-DD' or months 'YYYY-MM'
const periodsOf = ({ from, to, groupBy }) => {
  const list = [];
  if (groupBy === 'month') {
    let [y, m] = from.split('-').map(Number);
    const [ty, tm] = to.split('-').map(Number);
    while (y < ty || (y === ty && m <= tm)) {
      list.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m === 13) {
        m = 1;
        y += 1;
      }
    }
  } else {
    for (let day = from; day <= to; day = addDays(day, 1)) list.push(day);
  }
  return list;
};

const fail = (message) => {
  throw new AppError(message, 400);
};

// from / to of a query (default: the last 30 days ending today in Cairo), with the limits of the reports:
// at most 366 days; groupBy day (default) or month, and day only up to 92 days.
const readRange = (query, { groupBy: withGroupBy = false } = {}) => {
  const to = query.to ?? cairoDate();
  if (!isDate(to)) fail('to must be a date written YYYY-MM-DD (Egypt time)'); // checked first: the default from uses it
  const from = query.from ?? addDays(to, -29);
  if (!isDate(from)) fail('from must be a date written YYYY-MM-DD (Egypt time)');
  if (from > to) fail('from must not be after to');
  const days = daysBetween(from, to) + 1;
  if (days > 366) fail('The range is at most 366 days');

  const range = { from, to, start: cairoMidnight(from), end: cairoMidnight(addDays(to, 1)), days };
  if (withGroupBy) {
    const groupBy = query.groupBy ?? 'day';
    if (!['day', 'month'].includes(groupBy)) fail('groupBy must be day or month');
    if (groupBy === 'day' && days > 92) fail('Use groupBy=month for ranges longer than 92 days');
    range.groupBy = groupBy;
  }
  return range;
};

module.exports = { ZONE, isDate, cairoMidnight, cairoDate, addDays, daysBetween, periodsOf, readRange };
