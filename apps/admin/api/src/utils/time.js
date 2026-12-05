// Time helpers. Lengths in milliseconds, so no file writes 24 * 60 * 60 * 1000 by hand:
//   new Date(Date.now() + 7 * DAY)
// and yearsSince(date): whole years from a date until now (an age from a date of birth).

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const yearsSince = (date) => {
  const from = new Date(date);
  const now = new Date();
  let years = now.getUTCFullYear() - from.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < from.getUTCMonth() ||
    (now.getUTCMonth() === from.getUTCMonth() && now.getUTCDate() < from.getUTCDate());
  if (beforeBirthday) years -= 1;
  return years;
};

module.exports = { MINUTE, HOUR, DAY, yearsSince };
