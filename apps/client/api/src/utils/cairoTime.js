// Egypt time helpers. The database keeps UTC; people pick a date and a time in Egypt (Africa/Cairo, with summer
// time). fromCairoLocal turns "2026-12-05" + "17:00" (Egypt time) into the right UTC Date; cairoParts gives the
// weekday and HH:mm of a moment in Egypt (to compare with a provider's weekly availability).
const TIME_ZONE = "Africa/Cairo";
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const partsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "long"
});

const cairoParts = (date) => {
  const parts = Object.fromEntries(partsFormatter.formatToParts(new Date(date)).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: String(parts.weekday).toLowerCase(),
    hhmm: `${parts.hour}:${parts.minute}`,
    date: `${parts.year}-${parts.month}-${parts.day}`
  };
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

// "2026-12-05", "17:00" (Egypt time) -> Date (UTC). Returns null for an invalid input.
const fromCairoLocal = (dateStr, timeStr) => {
  if (!DATE_RE.test(String(dateStr || "")) || !TIME_RE.test(String(timeStr || ""))) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  const target = Date.UTC(y, m - 1, d, hh, mm);
  let guess = target - 2 * 60 * 60 * 1000; // Egypt is UTC+2 (UTC+3 in summer): two corrections are enough
  for (let i = 0; i < 2; i += 1) {
    const p = cairoParts(new Date(guess));
    guess += target - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  }
  const result = new Date(guess);
  if (Number.isNaN(result.getTime())) return null;
  // 2026-13-05 or 2026-02-30 roll over in Date.UTC: the round trip must give back exactly what was asked
  const back = cairoParts(result);
  return back.date === dateStr && back.hhmm === timeStr ? result : null;
};

// Reads a moment from a body: { preferredAt: ISO } or { date: "YYYY-MM-DD", time: "HH:mm" } (Egypt time)
const readMoment = ({ at, date, time }) => {
  if (typeof at === "string" && at) {
    const when = new Date(at);
    return Number.isNaN(when.getTime()) ? null : when;
  }
  return fromCairoLocal(date, time);
};

const toMinutes = (hhmm) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

module.exports = { TIME_ZONE, WEEKDAYS, cairoParts, fromCairoLocal, readMoment, toMinutes };
