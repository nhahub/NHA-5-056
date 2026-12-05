import { ApiError, apiRequest } from '@/lib/api/client';
import { AUTH_ENDPOINTS, adaptGoogle, adaptResetVerified, adaptUser } from './auth-endpoints';

function call(operation, input = {}, { signal } = {}) {
  const endpoint = AUTH_ENDPOINTS[operation];
  return apiRequest(endpoint.path, {
    method: endpoint.method,
    headers: { "X-Tabibi-Client": "web" },
    signal,
    body: endpoint.body ? endpoint.body(input) : undefined,
  });
}

/** Browser-side auth calls. All go through the same-origin /api/v1 rewrite with the httpOnly session cookie. */
export const authApi = {
  register: async (input) => adaptUser(await call('register', input)),
  login: async (input) => adaptUser(await call('login', input)),
  googleSignIn: async (input) => adaptGoogle(await call('googleSignIn', input)),
  forgotPassword: (input) => call('forgotPassword', input),
  verifyPasswordReset: async (input) => adaptResetVerified(await call('verifyPasswordReset', input)),
  resetPassword: (input) => call('resetPassword', input),
  logout: () => call('logout'),
  requestOtp: (input) => call('requestOtp', input),
  verifyEmail: (input) => call('verifyEmail', input),
  getMe: async ({ signal } = {}) => {
    try {
      const user = adaptUser(await call('getMe', {}, { signal }));
      if (!user) throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid session response.' });
      return user;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) return null;
      throw error;
    }
  },
};
