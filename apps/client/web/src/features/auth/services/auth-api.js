import { observeSessionError } from '@/lib/auth/session-events.mjs';
import { ApiError, apiRequest, requestApi } from '@/lib/api/client';
import { API_PROXY_PATH } from '@/lib/api/config.mjs';
import { AUTH_ENDPOINTS, adaptGoogle, adaptResetVerified, adaptUser } from './auth-endpoints';

const WEB_HEADERS = { 'X-Tabibi-Client': 'web' };
const AUTH_SESSION_MUTATIONS = new Set(['login', 'register', 'googleSignIn', 'verifyEmail', 'logout']);
let inflightMe = null;

function awaitWithSignal(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

export function resetInflightMe() {
  inflightMe = null;
}

/**
 * Coalesces concurrent /auth/me checks (e.g. LandingHeader useMe + SessionLifecycle startup)
 * into a single HTTP request while keeping per-caller abort semantics.
 */
export async function fetchMePayload({ signal, fresh = false } = {}) {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
  if (fresh || !inflightMe) {
    const request = requestApi(API_PROXY_PATH, AUTH_ENDPOINTS.getMe.path, { headers: WEB_HEADERS })
      .finally(() => {
        if (inflightMe === request) inflightMe = null;
      });
    inflightMe = request;
  }
  return awaitWithSignal(inflightMe, signal);
}

function call(operation, input = {}, { signal } = {}) {
  if (AUTH_SESSION_MUTATIONS.has(operation)) resetInflightMe();
  const endpoint = AUTH_ENDPOINTS[operation];
  return apiRequest(endpoint.path, {
    method: endpoint.method,
    headers: WEB_HEADERS,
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
  getMe: async ({ signal, fresh = false } = {}) => {
    try {
      const user = adaptUser(await fetchMePayload({ signal, fresh }));
      if (!user) throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid session response.' });
      return user;
    } catch (error) {
      observeSessionError(error);
      if ((error?.status === 401 || error?.status === 403) && error?.code !== 'SESSION_ORIGIN_REJECTED') return null;
      throw error;
    }
  },
};
