/**
 * src/lib/api.ts
 * ------------------------------------------------------------------
 * Centralized API client for the Tabibi Go Admin frontend.
 *
 * Security model (matches the backend, see api/docs/AUTHENTICATION-FLOW.md):
 * - The access token is kept IN MEMORY only. It is never written to localStorage or sessionStorage.
 * - The refresh token is an HttpOnly cookie set by the backend; JavaScript can never read it.
 * - The API is always called on the same origin (relative "/api/v1" URLs, proxied in dev by Vite) so
 *   the SameSite=Strict refresh cookie is sent back on POST /auth/refresh.
 *
 * The client transparently handles expired access tokens: on a 401 from a protected endpoint it runs a
 * single refresh (shared by all concurrent callers) and replays the original request once.
 *
 * Only a definite refusal of the refresh (401 / 403) ends the session. A server that does not answer (restarting,
 * offline, 5xx, 429) leaves the session as it is, so a moment of downtime never signs anyone out.
 */

import type {
  LoginResponse,
  LoginFormData,
  GetMeResponse,
  GetSessionsResponse,
  RevokeSessionResponse,
  LogoutResponse,
  MfaVerifyResponse,
  MfaEnrollStartResponse,
  MfaEnrollConfirmResponse,
  GenerateRecoveryCodesResponse,
  TokenResponse,
  RefreshTokenResponse,
  StaffRole,
  SessionInfo,
  SessionWithDetails,
  MfaDisableResponse,
} from '@/types/auth'
import { secondsSinceActivity } from '@/lib/activity'

// ------------------------------------------------------------------
// Configuration
// ------------------------------------------------------------------

// Relative by default: requests go to the same origin and are proxied to the API in development.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

// ------------------------------------------------------------------
// Types
// ------------------------------------------------------------------

export interface ApiError {
  status: 'error'
  message: string
  statusCode?: number
  /** The server's stable error code when it sent one (e.g. SESSION_IDLE). */
  code?: string
}

// Endpoints that never carry (or need) an access token. A 401 here is a real answer (bad credentials,
// wrong code, expired challenge), not an expired session, so we must not try to refresh.
const PUBLIC_ENDPOINTS = new Set<string>([
  '/auth/login',
  '/auth/refresh',
  '/auth/mfa/verify',
  '/auth/mfa/enroll/start',
  '/auth/mfa/enroll/confirm',
])

// ------------------------------------------------------------------
// Access token (in memory only)
// ------------------------------------------------------------------

let accessToken: string | null = null

interface SharedRefresh {
  response: RefreshTokenResponse
  receivedAt: number
  expiresAt: number | null
}

let sharedRefresh: SharedRefresh | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
  // A login, logout, or password change starts a different auth context. Never reuse another
  // session's broadcast response after the caller explicitly replaces the in-memory token.
  sharedRefresh = null
}

export function getAccessToken(): string | null {
  return accessToken
}

// ------------------------------------------------------------------
// Session-expired handler
// ------------------------------------------------------------------

let unauthorizedHandler: ((error?: unknown) => void) | null = null

/**
 * Register a callback fired when a protected request fails and the session cannot be refreshed
 * (refresh token expired/revoked). The provider uses it to clear auth state and send the user to login.
 * It receives the refusal of the refresh when there was one, so the sign-in screen can say why.
 */
export function setUnauthorizedHandler(handler: ((error?: unknown) => void) | null) {
  unauthorizedHandler = handler
}

/**
 * Fire the registered session-expired handler. Used by the RTK Query data layer
 * (`store/baseApi.ts`): when a protected request 401s and the refresh cookie is dead, the app must
 * clear auth state and return to login — the same reaction `request()` performs for the auth client.
 */
export function notifyUnauthorized(error?: unknown) {
  unauthorizedHandler?.(error)
}

/**
 * True when the server refused the session (401 / 403 from /auth/refresh): the person must sign in again.
 * False when the server could not be reached or failed (network error, 5xx, 429): the session may well be fine.
 */
export function isSessionRefusal(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const statusCode = (error as ApiError).statusCode
  return statusCode === 401 || statusCode === 403
}

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

/** Read a JSON body without throwing on empty responses (e.g. 204). */
async function parseBody(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text()
  if (!text) return {}
  try {
    return JSON.parse(text) as Record<string, unknown>
  } catch {
    return {}
  }
}

function toApiError(response: Response, body: Record<string, unknown>): ApiError {
  return {
    status: 'error',
    message: typeof body.message === 'string' && body.message ? body.message : 'An unexpected error occurred',
    statusCode: response.status,
    ...(typeof body.code === 'string' && body.code ? { code: body.code } : {}),
  }
}

/** Best-effort message extraction for any thrown value (ApiError, Error, ...). */
export function getApiErrorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return 'Something went wrong. Please try again.'
}

// ------------------------------------------------------------------
// Refresh (single-flight within a tab, coordinated across tabs)
// ------------------------------------------------------------------

// While a refresh is in flight every caller in this tab shares this promise. Across tabs, a Web Lock
// elects one refresher and BroadcastChannel shares the successful response in memory. Waiting tabs
// cancel their queued lock when that response arrives, so the rotating HttpOnly cookie is used once.
// Neither token nor response is ever written to localStorage or sessionStorage.
let refreshPromise: Promise<RefreshTokenResponse> | null = null
let refreshChannel: BroadcastChannel | null = null

const REFRESH_CHANNEL_NAME = 'tabibi-go:admin:auth-refresh'
const REFRESH_LOCK_NAME = 'tabibi-go:admin:refresh-token'
const MIN_TOKEN_LIFETIME_MS = 5_000
const FALLBACK_REFRESH_MAX_AGE_MS = 30_000

interface RefreshWaiter {
  resolve: (response: RefreshTokenResponse) => void
  reject: (reason: unknown) => void
}

const refreshWaiters = new Set<RefreshWaiter>()

function readTokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const claims = JSON.parse(window.atob(padded)) as { exp?: unknown }
    return typeof claims.exp === 'number' && Number.isFinite(claims.exp) ? claims.exp * 1000 : null
  } catch {
    return null
  }
}

function isRefreshResponse(value: unknown): value is RefreshTokenResponse {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<RefreshTokenResponse>
  return (
    candidate.status === 'success' &&
    typeof candidate.token === 'string' &&
    !!candidate.data &&
    typeof candidate.data === 'object' &&
    !!candidate.data.staff &&
    typeof candidate.data.staff === 'object' &&
    !!candidate.data.session &&
    typeof candidate.data.session === 'object'
  )
}

function rememberSharedRefresh(response: RefreshTokenResponse) {
  sharedRefresh = { response, receivedAt: Date.now(), expiresAt: readTokenExpiry(response.token) }
  accessToken = response.token
}

function getUsableSharedRefresh(
  rejectedToken?: string | null,
  minLifetimeMs = MIN_TOKEN_LIFETIME_MS,
): RefreshTokenResponse | null {
  if (!sharedRefresh) return null

  const hasTimeLeft = (lifetimeMs: number) =>
    sharedRefresh!.expiresAt !== null
      ? sharedRefresh!.expiresAt > Date.now() + lifetimeMs
      : Date.now() - sharedRefresh!.receivedAt < FALLBACK_REFRESH_MAX_AGE_MS

  if (!hasTimeLeft(MIN_TOKEN_LIFETIME_MS)) {
    sharedRefresh = null
    return null
  }
  // Still valid, but the caller wants a token that lasts longer (the scheduled refresh): rotate.
  if (!hasTimeLeft(minLifetimeMs)) return null

  // A protected request rejected this exact token. A broadcast of the same token is not a fix;
  // rotate again. A different, still-valid token means another tab already performed the refresh.
  if (rejectedToken && sharedRefresh.response.token === rejectedToken) return null
  return sharedRefresh.response
}

function settleRefreshWaiters(settle: (waiter: RefreshWaiter) => void) {
  const waiters = [...refreshWaiters]
  refreshWaiters.clear()
  waiters.forEach(settle)
}

function getRefreshChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof window.BroadcastChannel !== 'function') return null

  if (!refreshChannel) {
    try {
      refreshChannel = new window.BroadcastChannel(REFRESH_CHANNEL_NAME)
      refreshChannel.onmessage = (event: MessageEvent<unknown>) => {
        if (!event.data || typeof event.data !== 'object') return
        const message = event.data as { type?: unknown; response?: unknown; message?: unknown }

        if (message.type === 'refreshed' && isRefreshResponse(message.response)) {
          rememberSharedRefresh(message.response)
          settleRefreshWaiters((waiter) => waiter.resolve(message.response as RefreshTokenResponse))
          return
        }

        if (message.type === 'failed' && typeof message.message === 'string') {
          accessToken = null
          sharedRefresh = null
          const error = new Error(message.message)
          settleRefreshWaiters((waiter) => waiter.reject(error))
        }
      }
    } catch {
      refreshChannel = null
    }
  }

  return refreshChannel
}

function publishRefreshFailure(error: unknown) {
  accessToken = null
  sharedRefresh = null
  const message = getApiErrorMessage(error)

  try {
    getRefreshChannel()?.postMessage({ type: 'failed', message })
  } catch {
    // The requesting tab still receives the original error if cross-tab messaging is unavailable.
  }
}

// How long ago the person last used the admin (lib/activity.ts): the server counts that moment against the idle
// timeout. Nothing is sent before the first input, so a tab left open does not keep the session alive.
function activityHeaders(): Record<string, string> {
  const seconds = secondsSinceActivity()
  return seconds === null ? {} : { 'X-Admin-Idle-Seconds': String(seconds) }
}

async function performRefresh(): Promise<RefreshTokenResponse> {
  let response: Response
  let body: Record<string, unknown>

  try {
    response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...activityHeaders() },
    })
    body = await parseBody(response)
  } catch (error) {
    publishRefreshFailure(error)
    throw error
  }

  if (!response.ok) {
    const error = toApiError(response, body)
    publishRefreshFailure(error)
    throw error
  }

  if (!isRefreshResponse(body)) {
    const error = new Error('The server returned an invalid refresh response')
    publishRefreshFailure(error)
    throw error
  }

  rememberSharedRefresh(body)
  try {
    getRefreshChannel()?.postMessage({ type: 'refreshed', response: body })
  } catch {
    // The leader keeps its valid token; queued tabs fall back to their lock callback.
  }
  return body
}

async function performCoordinatedRefresh(
  rejectedToken?: string | null,
  minLifetimeMs = MIN_TOKEN_LIFETIME_MS,
): Promise<RefreshTokenResponse> {
  const channel = getRefreshChannel()
  const existing = getUsableSharedRefresh(rejectedToken, minLifetimeMs)
  if (existing) return existing

  // Older browsers retain the original per-tab behavior. Current Chrome, Edge, Firefox, and Safari
  // provide both APIs; the Web Lock is essential because BroadcastChannel alone cannot elect a leader.
  if (!channel || typeof navigator === 'undefined' || typeof navigator.locks?.request !== 'function') {
    return performRefresh()
  }

  const controller = new AbortController()
  let waiter: RefreshWaiter | null = null
  const messagePromise = new Promise<RefreshTokenResponse>((resolve, reject) => {
    waiter = { resolve, reject }
    refreshWaiters.add(waiter)
  })

  const lockPromise = navigator.locks.request(
    REFRESH_LOCK_NAME,
    { signal: controller.signal },
    async () => {
      // Let a result posted by the previous lock owner reach this tab before deciding to rotate.
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      const shared = getUsableSharedRefresh(rejectedToken, minLifetimeMs)
      if (shared) return shared
      return performRefresh()
    },
  )

  try {
    return await Promise.race([lockPromise, messagePromise])
  } finally {
    if (waiter) refreshWaiters.delete(waiter)
    // If BroadcastChannel won, cancel this tab's queued lock so it cannot perform a second rotation.
    controller.abort()
  }
}

export interface RefreshOptions {
  /**
   * Reuse a token another caller (or tab) just obtained only if it stays valid at least this long. The scheduled
   * refresh asks for more than the default, so it really renews a token that is about to expire (and reports the
   * person's activity, see lib/activity.ts) instead of reusing it until it runs out.
   */
  minLifetimeMs?: number
}

/**
 * Exchange the HttpOnly refresh cookie for a new access token (and a rotated refresh cookie).
 * Concurrent callers share one result, including callers in other tabs. `rejectedToken` identifies a
 * protected request that just received 401 so a same-token broadcast is not mistaken for recovery.
 */
export function refreshAccessToken(
  rejectedToken?: string | null,
  { minLifetimeMs }: RefreshOptions = {},
): Promise<RefreshTokenResponse> {
  if (!refreshPromise) {
    refreshPromise = performCoordinatedRefresh(rejectedToken, minLifetimeMs).finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

// ------------------------------------------------------------------
// Core request
// ------------------------------------------------------------------

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isPublic = PUBLIC_ENDPOINTS.has(endpoint)

  const send = async (): Promise<Response> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (options.headers) Object.assign(headers, options.headers as Record<string, string>)
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`

    return fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      credentials: 'include', // send/receive the refresh cookie
    })
  }

  let sentToken: string | null = null
  const sendWithToken = async (): Promise<Response> => {
    sentToken = accessToken
    return send()
  }

  let response = await sendWithToken()

  // Expired access token: refresh once, then replay the original request exactly once.
  if (response.status === 401 && !isPublic) {
    try {
      await refreshAccessToken(sentToken)
      response = await sendWithToken()
    } catch (error) {
      // Only a refused refresh ends the session; an unreachable server just fails this request with its own error.
      if (!isSessionRefusal(error)) throw error
      unauthorizedHandler?.(error)
      throw toApiError(response, await parseBody(response))
    }
  }

  const body = await parseBody(response)

  if (!response.ok) {
    if (response.status === 401 && !isPublic) unauthorizedHandler?.()
    throw toApiError(response, body)
  }

  return body as unknown as T
}

// ------------------------------------------------------------------
// API client
// ------------------------------------------------------------------

class ApiClient {
  // ---- Auth ----

  /** POST /auth/login */
  login(data: LoginFormData): Promise<LoginResponse> {
    return request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) })
  }

  /** POST /auth/refresh — rotate the session using the HttpOnly cookie (single-flight). */
  refreshToken(options: RefreshOptions = {}): Promise<RefreshTokenResponse> {
    return refreshAccessToken(undefined, options)
  }

  /** GET /auth/me */
  getMe(): Promise<GetMeResponse> {
    return request<GetMeResponse>('/auth/me', { method: 'GET' })
  }

  /** PATCH /auth/change-password */
  changePassword(currentPassword: string, newPassword: string, newPasswordConfirm: string): Promise<TokenResponse> {
    return request<TokenResponse>('/auth/change-password', {
      method: 'PATCH',
      body: JSON.stringify({ currentPassword, newPassword, newPasswordConfirm }),
    })
  }

  /** POST /auth/logout */
  logout(): Promise<LogoutResponse> {
    return request<LogoutResponse>('/auth/logout', { method: 'POST' })
  }

  /** POST /auth/logout-all */
  logoutAll(): Promise<LogoutResponse> {
    return request<LogoutResponse>('/auth/logout-all', { method: 'POST' })
  }

  /** GET /auth/sessions */
  getSessions(): Promise<GetSessionsResponse> {
    return request<GetSessionsResponse>('/auth/sessions', { method: 'GET' })
  }

  /** DELETE /auth/sessions/:id */
  revokeSession(sessionId: string): Promise<RevokeSessionResponse> {
    return request<RevokeSessionResponse>(`/auth/sessions/${sessionId}`, { method: 'DELETE' })
  }

  // ---- MFA ----

  /**
   * POST /auth/mfa/verify — second login step.
   * Send either the 6-digit TOTP `code` or a `recoveryCode`, never both.
   */
  verifyMfa(mfaToken: string, code?: string, recoveryCode?: string): Promise<MfaVerifyResponse> {
    const body = recoveryCode ? { mfaToken, recoveryCode } : { mfaToken, code }
    return request<MfaVerifyResponse>('/auth/mfa/verify', { method: 'POST', body: JSON.stringify(body) })
  }

  /** POST /auth/mfa/enroll/start */
  startMfaEnrollment(mfaToken: string): Promise<MfaEnrollStartResponse> {
    return request<MfaEnrollStartResponse>('/auth/mfa/enroll/start', {
      method: 'POST',
      body: JSON.stringify({ mfaToken }),
    })
  }

  /** POST /auth/mfa/enroll/confirm */
  confirmMfaEnrollment(mfaToken: string, code: string): Promise<MfaEnrollConfirmResponse> {
    return request<MfaEnrollConfirmResponse>('/auth/mfa/enroll/confirm', {
      method: 'POST',
      body: JSON.stringify({ mfaToken, code }),
    })
  }

  /** POST /auth/mfa/disable (requires the current password again) */
  disableMfa(currentPassword: string, code?: string, recoveryCode?: string): Promise<MfaDisableResponse> {
    const body = recoveryCode ? { currentPassword, recoveryCode } : { currentPassword, code }
    return request<MfaDisableResponse>('/auth/mfa/disable', { method: 'POST', body: JSON.stringify(body) })
  }

  /** POST /auth/mfa/recovery-codes (requires the current password again) */
  generateRecoveryCodes(currentPassword: string, code: string): Promise<GenerateRecoveryCodesResponse> {
    return request<GenerateRecoveryCodesResponse>('/auth/mfa/recovery-codes', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, code }),
    })
  }

  // ---- Generic authenticated JSON helpers ----

  get<T = unknown>(endpoint: string, signal?: AbortSignal): Promise<T> {
    return request<T>(endpoint, { method: 'GET', ...(signal ? { signal } : {}) })
  }

  post<T = unknown>(endpoint: string, data?: unknown): Promise<T> {
    return request<T>(endpoint, { method: 'POST', ...(data !== undefined ? { body: JSON.stringify(data) } : {}) })
  }
  put<T = unknown>(endpoint: string, data?: unknown): Promise<T> {
    return request<T>(endpoint, { method: 'PUT', ...(data !== undefined ? { body: JSON.stringify(data) } : {}) })
  }
  delete<T = unknown>(endpoint: string): Promise<T> {
    return request<T>(endpoint, { method: 'DELETE' })
  }

  patch<T = unknown>(endpoint: string, data?: unknown): Promise<T> {
    return request<T>(endpoint, {
      method: 'PATCH',
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    })
  }
}

// ------------------------------------------------------------------
// Default client instance
// ------------------------------------------------------------------

export const api = new ApiClient()

// ------------------------------------------------------------------
// Session policy (mirrors backend constants/security.js SESSION_POLICY)
// ------------------------------------------------------------------

/**
 * Maximum session length per role (hours). Used to derive a display-only `endsAt` for sessions that
 * come from login responses (the sessions list endpoint already returns it).
 * - owner: 8 hours
 * - super-admin: 12 hours
 * - admin: 12 hours
 */
const SESSION_MAX_HOURS: Record<StaffRole, number> = {
  owner: 8,
  'super-admin': 12,
  admin: 12,
}

export function computeSessionEndsAt(session: SessionInfo, role: StaffRole): string {
  const maxHours = SESSION_MAX_HOURS[role] || 8
  const createdAt = new Date(session.createdAt)
  return new Date(createdAt.getTime() + maxHours * 60 * 60 * 1000).toISOString()
}

export function enrichSession(session: SessionInfo, role: StaffRole, isCurrent = false): SessionWithDetails {
  return {
    ...session,
    endsAt: computeSessionEndsAt(session, role),
    current: isCurrent,
  }
}
