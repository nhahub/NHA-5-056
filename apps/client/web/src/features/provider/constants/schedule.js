/** Day values as the Client API stores them; the Egyptian week starts on Saturday. */
export const WEEK_DAYS = Object.freeze(['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday']);

/** 30-minute slots from 07:00 to 23:30, as "HH:mm". */
export const TIME_SLOTS = Object.freeze(
  Array.from({ length: 34 }, (_, index) => {
    const minutes = 7 * 60 + index * 30;
    const hours = String(Math.floor(minutes / 60)).padStart(2, '0');
    return `${hours}:${String(minutes % 60).padStart(2, '0')}`;
  }),
);

export const DEFAULT_SHIFT = Object.freeze({ startTime: '10:00', endTime: '18:00' });

/** Session lengths offered when creating a service (minutes). */
export const SERVICE_DURATIONS = Object.freeze([30, 45, 60, 90, 120]);
