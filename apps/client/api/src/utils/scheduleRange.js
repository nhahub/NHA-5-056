const { cairoParts } = require('./cairoTime');
const { httpError } = require('./httpError');
const DAY = 86400000;
const invalid = () => httpError(400, 'Invalid schedule range. Use YYYY-MM-DD dates, up to 30 days.', 'INVALID_SCHEDULE_RANGE');
function civilDay(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) throw invalid();
  const ms = Date.parse(`${key}T00:00:00Z`);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== key || key < '2000-01-01' || key > '2100-01-01') throw invalid();
  return ms;
}
// First instant of the Cairo civil date, including days on which DST skips midnight.
function cairoBoundary(key) {
  const civil = civilDay(key);
  let lo = civil - DAY, hi = civil + DAY;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (cairoParts(mid).date < key) lo = mid; else hi = mid;
  }
  return new Date(hi);
}
function scheduleFilter(query, { allowUnscheduled = false } = {}) {
  const { dateFrom, dateTo, unscheduled } = query;
  if (unscheduled !== undefined) {
    if (!allowUnscheduled || unscheduled !== 'true' || dateFrom !== undefined || dateTo !== undefined) throw invalid();
    return { $not: { $type: 'date' } };
  }
  if (dateFrom === undefined && dateTo === undefined) return null;
  const days = (civilDay(dateTo) - civilDay(dateFrom)) / DAY;
  if (days < 1 || days > 30) throw invalid();
  return { $gte: cairoBoundary(dateFrom), $lt: cairoBoundary(dateTo) };
}
module.exports = { cairoBoundary, scheduleFilter };
