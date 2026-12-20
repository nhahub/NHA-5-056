// Status values exactly as the Client API sends them.
export const REQUEST_STATUS = Object.freeze({ OPEN: 'open' });

export const BOOKING_STATUS = Object.freeze({
  CONFIRMED: 'confirmed',
  UPCOMING: 'upcoming',
  COMPLETED: 'completed',
});

// A booking the patient is still waiting for (a visit that has not happened yet).
export const UPCOMING_BOOKING_STATUSES = new Set([BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.UPCOMING]);
