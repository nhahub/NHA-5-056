import { formatSeconds } from './format-time';

// API error code -> message key in auth.json.
const BY_CODE = {
  NETWORK_ERROR: 'errors.network',
  EMAIL_TAKEN: 'errors.emailTaken',
  PHONE_TAKEN: 'errors.phoneTaken',
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  UNVERIFIED: 'errors.unverified',
  OTP_INVALID: 'errors.otpInvalid',
  OTP_EXPIRED: 'errors.otpInvalid',
  ACCOUNT_INACTIVE: 'errors.accountInactive',
  ACCOUNT_LOCKED: 'errors.accountLocked',
  GOOGLE_TOKEN_INVALID: 'errors.googleFailed',
  GOOGLE_NOT_CONFIGURED: 'errors.googleUnavailable',
  GOOGLE_LINK_REQUIRED: 'errors.googleLinkRequired',
  RESET_TOKEN_INVALID: 'errors.otpInvalid',
  SESSION_NOT_ESTABLISHED: 'errors.sessionNotEstablished',
  VALIDATION_ERROR: 'errors.validation',
  RATE_LIMITED: 'errors.rateLimited',
};

const FIELD_BY_CODE = {
  PHONE_TAKEN: 'phone',
  EMAIL_TAKEN: 'email',
  INVALID_CREDENTIALS: 'password',
};

const VALIDATION_FIELD_KEYS = {
  identifier: 'validation.identifierInvalid',
  fullName: 'validation.nameMinWords',
  email: 'validation.emailInvalid',
  phone: 'validation.phoneInvalid',
  password: 'validation.passwordRules',
  newPassword: 'validation.passwordRules',
  code: 'validation.otpInvalid',
};

// Keys whose message includes {time}; without a retry time we use the "...Later" variant.
const TIMED = new Set(['errors.accountLocked', 'errors.rateLimited']);

export function getApiErrorField(error) {
  if (!error) return null;
  if (FIELD_BY_CODE[error.code]) return FIELD_BY_CODE[error.code];
  if (error.code === 'VALIDATION_ERROR') {
    return error.details?.field ?? error.details?.errors?.[0]?.field ?? null;
  }
  return null;
}

export function getApiErrorKey(error, { fallback } = {}) {
  if (!error) return null;
  if (error.code === 'VALIDATION_ERROR') {
    const field = getApiErrorField(error);
    if (field && VALIDATION_FIELD_KEYS[field]) return VALIDATION_FIELD_KEYS[field];
  }
  const key = BY_CODE[error.code];
  if (key) return key;

  const status = error.status ?? 0;
  if (status === 0) return 'errors.network';
  if (status === 429) return 'errors.rateLimited';
  if (status >= 500) return 'errors.server';
  if (fallback && status >= 400) return fallback;
  return 'errors.generic';
}

/**
 * Turns an ApiError into a translated message. Never shows raw API text.
 */
export function errorToMessage(error, t, options = {}) {
  const key = getApiErrorKey(error, options);
  if (!key) return null;

  if (TIMED.has(key)) {
    const time = formatSeconds(error.retryAfter);
    return time ? t(key, { time }) : t(`${key}Later`);
  }
  return t(key);
}
