/** Cookie session check shared by the server guard. Never retry a mutation or invent a refresh flow. */
export async function checkSession({ cookieHeader, readUser, wait = ms => new Promise(resolve => setTimeout(resolve, ms)), timeoutMs = 8000 }) {
  if (!cookieHeader) return { state: 'guest', user: null };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const user = await readUser({ cookieHeader, signal: AbortSignal.timeout(timeoutMs) });
      return user ? { state: 'ok', user } : { state: 'unavailable', user: null };
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) return { state: ['SESSION_EXPIRED', 'SESSION_ENDED'].includes(error.code) ? 'expired' : 'guest', user: null };
      const transient = error?.code === 'NETWORK_ERROR' || [502, 503, 504].includes(error?.status) || error?.name === 'TimeoutError';
      if (!transient || attempt === 1) break;
      await wait(400);
    }
  }
  return { state: 'unavailable', user: null };
}
