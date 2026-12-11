export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 60;
export const SUCCESS_DELAY_MS = 700;

export const ROLES = Object.freeze({ PATIENT: 'patient', PROVIDER: 'provider' });
export const INTENT_PROVIDER = 'provider';

export const AUTH_ROUTES = Object.freeze({
  entry: '/auth',
  login: '/auth/login',
  register: '/auth/register',
  verify: '/auth/verify',
  role: '/auth/role',
  forgot: '/auth/forgot',
  reset: '/auth/reset',
});

export const HOME_ROUTES = Object.freeze({
  patient: '/patient/dashboard',
  // The provider home shows setup progress until the account is approved, so both go to /provider.
  providerOnboarding: '/provider',
  providerDashboard: '/provider',
});

// How the Client API expects phone numbers: 'local' => 01XXXXXXXXX, 'e164' => +201XXXXXXXXX
export const PHONE_API_FORMAT = 'e164';
