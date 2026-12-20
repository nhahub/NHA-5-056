/**
 * The ONLY file that knows the Client API contract for authentication.
 * Wired directly to the routes, bodies, and response shapes in apps/client/api.
 */
import { toApiPhone } from '../utils/phone';

export const AUTH_ENDPOINTS = {
  register: {
    method: 'POST',
    path: '/auth/register',
    body: ({ fullName, email, phone, password, role }) => ({
      fullName,
      email,
      phone: toApiPhone(phone),
      password,
      role,
    }),
  },
  login: {
    method: 'POST',
    path: '/auth/login',
    body: ({ identifier, password }) => ({ identifier, password }),
  },
  googleSignIn: {
    method: 'POST',
    path: '/auth/google',
    body: ({ credential, role }) => ({
      idToken: credential,
      ...(role ? { role } : {}),
    }),
  },
  forgotPassword: {
    method: 'POST',
    path: '/auth/forgot-password',
    body: ({ email }) => ({ email }),
  },
  verifyPasswordReset: {
    method: 'POST',
    path: '/auth/verify-password-reset',
    body: ({ email, code }) => ({ email, code }),
  },
  resetPassword: {
    method: 'POST',
    path: '/auth/reset-password',
    body: ({ resetToken, newPassword }) => ({ resetToken, newPassword }),
  },
  getMe: { method: 'GET', path: '/auth/me' },
  logout: { method: 'POST', path: '/auth/logout' },
  requestOtp: {
    method: 'POST',
    path: '/auth/otp/request',
    body: ({ email }) => ({ email }),
  },
  verifyEmail: {
    method: 'POST',
    path: '/auth/otp/verify',
    body: ({ email, code }) => ({ email, code }),
  },
};

/** Accepts { status/success, data: {...} } or a bare object. */
export function unwrap(json) {
  return json?.data ?? json ?? {};
}

/** The user shape the frontend uses everywhere. */
export function adaptUser(json) {
  const data = unwrap(json);
  const raw = data?.user ?? data;
  if (!raw || typeof raw !== 'object' || !(raw.id || raw._id)) return null;
  const role = typeof raw.role === 'string' ? raw.role.toLowerCase() : null;
  return {
    id: String(raw.id ?? raw._id),
    fullName: raw.fullName ?? raw.name ?? '',
    phone: raw.phone ?? null,
    email: raw.email ?? null,
    role: role === 'patient' || role === 'provider' ? role : null,
    providerOnboardingComplete: Boolean(raw.providerOnboardingComplete ?? raw.provider?.onboardingComplete),
  };
}

export function adaptGoogle(json) {
  const data = unwrap(json);
  return { user: adaptUser(json), isNew: Boolean(data.isNew) };
}

export function adaptResetVerified(json) {
  const data = unwrap(json);
  return { resetToken: data.resetToken ?? null };
}
