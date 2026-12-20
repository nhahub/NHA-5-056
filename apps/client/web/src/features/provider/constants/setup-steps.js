/**
 * Profile completion steps, in order. Weights add up to 100 and drive the "ملفك مكتمل X%" banner.
 * Documents weigh the most: nothing moves until the admin can review them.
 */
export const SETUP_STEPS = Object.freeze([
  { key: 'profile', weight: 25 },
  { key: 'areas', weight: 10 },
  { key: 'schedule', weight: 10 },
  { key: 'documents', weight: 40 },
  { key: 'submit', weight: 15 },
]);

export const SETUP_STEP_KEYS = SETUP_STEPS.map((step) => step.key);

/** Minimum bio length for the profile step to count as done. */
export const BIO_MIN_LENGTH = 30;
export const BIO_MAX_LENGTH = 600;
