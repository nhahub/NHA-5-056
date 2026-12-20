
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/contexts/AuthContext.tsx
 * ------------------------------------------------------------------
 * Authentication state for the Tabibi Go Admin frontend.
 *
 * Responsibilities:
 * - Login (password) and the two two-factor steps (verify / first-time enroll)
 * - Session restoration on page load via POST /auth/refresh (the access token is in memory only)
 * - Automatic access-token refresh while signed in
 * - Logout and auth-state cleanup
 *
 * Only a definite refusal from the server (401 / 403) signs the person out, and the sign-in screen then says why
 * (idle, maximum length, used from another place, ...). A server that does not answer (restarting, offline) never
 * signs anyone out: page load keeps checking for a while, and a running session simply tries again shortly.
 *
 * The access token never touches persistent storage: on reload it is re-issued by the backend from the
 * HttpOnly refresh cookie. See api/docs/AUTHENTICATION-FLOW.md (section 18).
 */

import { useEffect, useReducer, useRef, useCallback, useState } from 'react'
import { toast } from 'sonner'
import { store } from '@/store'
import { baseApi } from '@/store/baseApi'

import type {
  AuthState,
  Staff,
  SessionInfo,
  LoginSuccessResponse,
  LoginMfaResponse,
  LoginMfaEnrollResponse,
  MfaDisableResponse,
  GenerateRecoveryCodesResponse,
} from '@/types/auth'

import {
  api,
  enrichSession,
  setAccessToken,
  setUnauthorizedHandler,
  getApiErrorMessage,
  isSessionRefusal,
  type ApiError,
} from '@/lib/api'
import { trackActivity } from '@/lib/activity'

import { AuthContext, type AuthContextValue, type AuthProviderProps } from './AuthContext.types'

// How often the in-memory access token is renewed while signed in. Access tokens last 5 minutes
// (SESSION_POLICY), so refreshing every 4 minutes keeps a comfortable margin.
const REFRESH_INTERVAL_MS = 4 * 60 * 1000
// The scheduled refresh renews a token that has less than this left, even when another tab shared it: it is due.
// A token another tab renewed a moment ago (about 5 minutes left) is reused instead of rotating twice.
const SCHEDULED_REFRESH_MIN_LIFETIME_MS = 90 * 1000

// Page load: when the server does not answer (the Admin API restarting, a network blip), check again after these
// pauses before showing the "can't reach the server" screen. A refusal (401 / 403) is final at once.
const RESTORE_RETRY_DELAYS_MS = [500, 1000, 2000, 3000, 4000]

// A running session whose refresh got no answer keeps its token and tries again after this long.
const REFRESH_RETRY_MS = 15 * 1000

// Codes the server sends when it refuses a session, explained on the sign-in screen (components/auth/SignedOutNotice).
const EXPLAINED_REFUSALS = new Set([
  'SESSION_IDLE',
  'SESSION_MAX_LENGTH',
  'SESSION_REUSED',
  'SESSION_PASSWORD_CHANGED',
  'SESSION_MFA_REQUIRED',
  'STAFF_INACTIVE',
  'ORIGIN_NOT_ALLOWED',
])

// This tab was signed in before (sessionStorage survives a reload of the same tab). Only a flag, never a token:
// it lets the sign-in screen tell "your sign-in was lost" apart from a first visit.
const SIGNED_IN_FLAG = 'tabibi_admin_signed_in'

function setSignedInFlag(signedIn: boolean) {
  try {
    if (signedIn) window.sessionStorage.setItem(SIGNED_IN_FLAG, '1')
    else window.sessionStorage.removeItem(SIGNED_IN_FLAG)
  } catch {
    // Storage disabled: the reason is simply not explained.
  }
}

function wasSignedIn(): boolean {
  try {
    return window.sessionStorage.getItem(SIGNED_IN_FLAG) === '1'
  } catch {
    return false
  }
}

/** Why a refused session ended, for the sign-in screen. null = nothing worth explaining (e.g. a first visit). */
function signedOutReason(error: unknown, signedInBefore: boolean): string | null {
  const code = error && typeof error === 'object' ? (error as ApiError).code : undefined
  if (code && EXPLAINED_REFUSALS.has(code)) return code
  if (!signedInBefore) return null
  // Signed in a moment ago, yet the browser sent no refresh cookie: it did not keep it.
  return code === 'NO_REFRESH_TOKEN' ? 'COOKIE_MISSING' : 'SESSION_ENDED'
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// ------------------------------------------------------------------
// Initial state
// ------------------------------------------------------------------

const initialState: AuthState = {
  user: null,
  session: null,
  token: null,
  isLoading: false,
  isInitialized: false,
  error: null,
  mfaToken: null,
  mfaRequired: false,
  mfaSetupRequired: false,
  signedOutReason: null,
  restoreFailed: false,
}

const initialMfaEnrollState = {
  otpauthUrl: '',
  secret: '',
  recoveryCodes: [] as string[],
  enrollError: null as string | null,
}

// ------------------------------------------------------------------
// Actions
// ------------------------------------------------------------------

type AuthAction =
  | { type: 'LOGIN_START' }
  | { type: 'LOGIN_SUCCESS'; payload: { staff: Staff; session: SessionInfo; token: string } }
  | { type: 'LOGIN_MFA_REQUIRED'; payload: { mfaToken: string } }
  | { type: 'LOGIN_MFA_ENROLL_REQUIRED'; payload: { mfaToken: string } }
  | { type: 'LOGIN_ERROR'; payload: string }
  | { type: 'LOGOUT'; reason?: string | null }
  | { type: 'TOKEN_REFRESH'; payload: { staff: Staff; session: SessionInfo; token: string } }
  | { type: 'RESTORE_DONE'; reason?: string | null; unreachable?: boolean }
  | { type: 'RESTORE_RETRY' }
  | { type: 'CLEAR_AUTH' }

// ------------------------------------------------------------------
// Reducer
// ------------------------------------------------------------------

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, isLoading: true, error: null, signedOutReason: null }

    case 'LOGIN_SUCCESS':
      return {
        ...state,
        isLoading: false,
        isInitialized: true,
        user: action.payload.staff,
        session: action.payload.session,
        token: action.payload.token,
        mfaRequired: false,
        mfaSetupRequired: false,
        mfaToken: null,
        error: null,
        signedOutReason: null,
        restoreFailed: false,
      }

    case 'LOGIN_MFA_REQUIRED':
      return {
        ...state,
        isLoading: false,
        isInitialized: true,
        mfaRequired: true,
        mfaSetupRequired: false,
        mfaToken: action.payload.mfaToken,
        error: null,
      }

    case 'LOGIN_MFA_ENROLL_REQUIRED':
      return {
        ...state,
        isLoading: false,
        isInitialized: true,
        mfaRequired: false,
        mfaSetupRequired: true,
        mfaToken: action.payload.mfaToken,
        error: null,
      }

    case 'LOGIN_ERROR':
      return { ...state, isLoading: false, isInitialized: true, error: action.payload }

    case 'LOGOUT':
      // Keep isInitialized so we do not fall back to the boot spinner after a deliberate sign-out.
      return { ...initialState, isInitialized: true, signedOutReason: action.reason ?? null }

    case 'TOKEN_REFRESH':
      return {
        ...state,
        token: action.payload.token,
        user: action.payload.staff,
        session: action.payload.session,
      }

    case 'RESTORE_DONE':
      return {
        ...state,
        isInitialized: true,
        signedOutReason: action.reason ?? state.signedOutReason,
        restoreFailed: action.unreachable === true,
      }

    case 'RESTORE_RETRY':
      return { ...state, isInitialized: false, restoreFailed: false }

    case 'CLEAR_AUTH':
      return { ...state, mfaRequired: false, mfaSetupRequired: false, mfaToken: null }

    default:
      return state
  }
}

// ------------------------------------------------------------------
// Provider
// ------------------------------------------------------------------

export function AuthProvider({ children }: AuthProviderProps) {
  const { text: adminText } = useAdminTextLocale()

  const [state, dispatchState] = useReducer(authReducer, initialState)
  const authScope = useRef('')
  const dispatch = useCallback((action: AuthAction) => {
    if (action.type === 'LOGIN_SUCCESS') setSignedInFlag(true)
    else if (action.type === 'LOGOUT') setSignedInFlag(false)
    let nextScope = authScope.current
    if (action.type === 'LOGIN_SUCCESS' || action.type === 'TOKEN_REFRESH') {
      const { staff } = action.payload
      nextScope = JSON.stringify([staff.id, staff.role, [...staff.permissions].sort()])
    } else if (action.type === 'LOGOUT') nextScope = ''
    if (nextScope !== authScope.current || action.type === 'LOGOUT') {
      authScope.current = nextScope
      store.dispatch(baseApi.util.getRunningQueriesThunk()).forEach(query => query.abort())
      store.dispatch(baseApi.util.getRunningMutationsThunk()).forEach(mutation => mutation.abort())
      store.dispatch(baseApi.util.resetApiState())
    }
    dispatchState(action)
  }, [])

  // The mfa step token lives in a ref: it is not part of the rendered UI.
  const mfaTokenRef = useRef<string | null>(null)

  // ------------------------------------------------------------------
  // MFA enrollment (local UI state, cleared explicitly — never on unmount)
  // ------------------------------------------------------------------

  const [mfaEnrollState, setMfaEnrollState] = useState(initialMfaEnrollState)
  const [mfaEnrollComplete, setMfaEnrollComplete] = useState(false)

  const clearMfaEnrollState = useCallback(() => {
    setMfaEnrollState(initialMfaEnrollState)
    setMfaEnrollComplete(false)
  }, [])

  // ------------------------------------------------------------------
  // Session expired handler (wired into the API client)
  // ------------------------------------------------------------------

  // The server refused the session while the person was working: back to sign-in, which says why.
  useEffect(() => {
    setUnauthorizedHandler((error) => {
      setAccessToken(null)
      mfaTokenRef.current = null
      dispatch({ type: 'LOGOUT', reason: signedOutReason(error, true) })
    })
    return () => setUnauthorizedHandler(null)
  }, [dispatch])

  // Input anywhere on the page counts as use of the admin (reported with each refresh, see lib/activity.ts)
  useEffect(() => trackActivity(), [])

  // ------------------------------------------------------------------
  // Session restoration on page load
  // ------------------------------------------------------------------

  // Bumped by retryRestore() to run the check again
  const [restoreRun, setRestoreRun] = useState(0)

  useEffect(() => {
    let active = true

    const restore = async () => {
      for (let attempt = 0; ; attempt += 1) {
        try {
          const response = await api.refreshToken()
          if (!active) return
          const { staff, session } = response.data
          dispatch({
            type: 'LOGIN_SUCCESS',
            payload: { staff, session: enrichSession(session, staff.role, true), token: response.token },
          })
          dispatch({ type: 'RESTORE_DONE' })
          return
        } catch (error) {
          if (!active) return
          if (isSessionRefusal(error)) {
            // No valid session (first visit, idle, signed out elsewhere, ...): stay signed out, and say why if it matters.
            const reason = signedOutReason(error, wasSignedIn())
            setSignedInFlag(false)
            dispatch({ type: 'RESTORE_DONE', reason })
            return
          }
          // No answer from the server: the session may be fine, so do not sign out. Check again shortly.
          if (attempt >= RESTORE_RETRY_DELAYS_MS.length) {
            dispatch({ type: 'RESTORE_DONE', unreachable: true })
            return
          }
          await wait(RESTORE_RETRY_DELAYS_MS[attempt])
          if (!active) return
        }
      }
    }
    void restore()

    return () => {
      active = false
    }
  }, [restoreRun, dispatch])

  const retryRestore = useCallback(() => {
    dispatch({ type: 'RESTORE_RETRY' })
    setRestoreRun((run) => run + 1)
  }, [dispatch])

  // ------------------------------------------------------------------
  // Login (password step)
  // ------------------------------------------------------------------

  const login = useCallback(async (email: string, password: string) => {
    dispatch({ type: 'LOGIN_START' })

    try {
      const response = await api.login({ email, password })

      if ('token' in response) {
        const success = response as LoginSuccessResponse
        setAccessToken(success.token)
        dispatch({
          type: 'LOGIN_SUCCESS',
          payload: {
            staff: success.data.staff,
            session: enrichSession(success.data.session, success.data.staff.role, true),
            token: success.token,
          },
        })
        toast.success(adminText("Welcome back"))
      } else if ('mfaRequired' in response) {
        const mfa = response as LoginMfaResponse
        mfaTokenRef.current = mfa.mfaToken
        dispatch({ type: 'LOGIN_MFA_REQUIRED', payload: { mfaToken: mfa.mfaToken } })
      } else {
        const enroll = response as LoginMfaEnrollResponse
        mfaTokenRef.current = enroll.mfaToken
        dispatch({ type: 'LOGIN_MFA_ENROLL_REQUIRED', payload: { mfaToken: enroll.mfaToken } })
      }
    } catch (error) {
      const message = getApiErrorMessage(error)
      dispatch({ type: 'LOGIN_ERROR', payload: message })
      toast.error(message)
    }
  }, [])

  // ------------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------------

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // The local state is cleared regardless: a failed logout must never trap the user in the app.
    }
    setAccessToken(null)
    mfaTokenRef.current = null
    clearMfaEnrollState()
    dispatch({ type: 'LOGOUT' })
    toast.success(adminText("Signed out"))
  }, [clearMfaEnrollState])

  // ------------------------------------------------------------------
  // MFA verification (normal login)
  // ------------------------------------------------------------------

  const verifyMfa = useCallback(async ({ code, recoveryCode }: { code?: string; recoveryCode?: string }) => {
    const token = mfaTokenRef.current
    if (!token) {
      toast.error(adminText("Your verification session has expired. Please sign in again."))
      dispatch({ type: 'CLEAR_AUTH' })
      return
    }

    dispatch({ type: 'LOGIN_START' })

    try {
      const response = await api.verifyMfa(token, code, recoveryCode)
      setAccessToken(response.token)
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          staff: response.data.staff,
          session: enrichSession(response.data.session, response.data.staff.role, true),
          token: response.token,
        },
      })
      toast.success(adminText("Two-factor authentication verified"))
    } catch (error) {
      const message = getApiErrorMessage(error)
      dispatch({ type: 'LOGIN_ERROR', payload: message })
      toast.error(message)
    }
  }, [])

  // ------------------------------------------------------------------
  // MFA enrollment (first-time)
  // ------------------------------------------------------------------

  const startMfaEnrollment = useCallback(async () => {
    const token = mfaTokenRef.current
    if (!token) {
      toast.error(adminText("Your setup session has expired. Please sign in again."))
      dispatch({ type: 'CLEAR_AUTH' })
      return
    }

    setMfaEnrollState((prev) => ({ ...prev, enrollError: null }))

    try {
      const response = await api.startMfaEnrollment(token)
      setMfaEnrollState({
        otpauthUrl: response.data.otpauthUrl,
        secret: response.data.secret,
        recoveryCodes: [],
        enrollError: null,
      })
    } catch (error) {
      const message = getApiErrorMessage(error)
      setMfaEnrollState((prev) => ({ ...prev, enrollError: message }))
      toast.error(message)
    }
  }, [])

  const confirmMfaEnrollment = useCallback(async (code: string) => {
    const token = mfaTokenRef.current
    if (!token) {
      toast.error(adminText("Your setup session has expired. Please sign in again."))
      dispatch({ type: 'CLEAR_AUTH' })
      return
    }

    dispatch({ type: 'LOGIN_START' })

    try {
      const response = await api.confirmMfaEnrollment(token, code)
      setAccessToken(response.token)

      // Keep the recovery codes on screen: the session is created but the user must save them first.
      setMfaEnrollState({
        otpauthUrl: '',
        secret: '',
        recoveryCodes: response.data.recoveryCodes || [],
        enrollError: null,
      })
      setMfaEnrollComplete(true)

      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          staff: response.data.staff,
          session: enrichSession(response.data.session, response.data.staff.role, true),
          token: response.token,
        },
      })
      toast.success(adminText("Two-factor authentication enabled"))
    } catch (error) {
      const message = getApiErrorMessage(error)
      dispatch({ type: 'LOGIN_ERROR', payload: message })
      toast.error(message)
    }
  }, [])

  // ------------------------------------------------------------------
  // Clear the in-progress MFA state (back to the password step)
  // ------------------------------------------------------------------

  const clearMfaState = useCallback(() => {
    mfaTokenRef.current = null
    clearMfaEnrollState()
    dispatch({ type: 'CLEAR_AUTH' })
  }, [clearMfaEnrollState])

  // ------------------------------------------------------------------
  // Token refresh
  // ------------------------------------------------------------------

  // Always the latest refreshToken, so timers never need to depend on the callback identity
  const refreshTokenRef = useRef<() => Promise<void>>(async () => {})

  // A refresh that got no answer is tried again after REFRESH_RETRY_MS (one pending retry at most)
  const refreshRetryRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cancelRefreshRetry = useCallback(() => {
    if (refreshRetryRef.current) clearTimeout(refreshRetryRef.current)
    refreshRetryRef.current = null
  }, [])

  const refreshToken = useCallback(async () => {
    cancelRefreshRetry()
    try {
      const response = await api.refreshToken({ minLifetimeMs: SCHEDULED_REFRESH_MIN_LIFETIME_MS })
      const { staff, session } = response.data
      dispatch({
        type: 'TOKEN_REFRESH',
        payload: { staff, session: enrichSession(session, staff.role, false), token: response.token },
      })
    } catch (error) {
      if (isSessionRefusal(error)) {
        setAccessToken(null)
        dispatch({ type: 'LOGOUT', reason: signedOutReason(error, true) })
        return
      }
      // The server did not answer (restarting, offline): keep the session and try again shortly.
      refreshRetryRef.current = setTimeout(() => {
        refreshRetryRef.current = null
        void refreshTokenRef.current()
      }, REFRESH_RETRY_MS)
    }
  }, [cancelRefreshRetry, dispatch])

  // Keep an always-fresh reference so the interval never needs to depend on the callback identity.
  useEffect(() => {
    refreshTokenRef.current = refreshToken
  }, [refreshToken])

  useEffect(() => {
    if (!state.token) return
    const id = setInterval(() => {
      void refreshTokenRef.current()
    }, REFRESH_INTERVAL_MS)
    return () => clearInterval(id)
  }, [state.token])

  // Signed out (or unmounted): a pending retry must not run
  useEffect(() => {
    if (!state.token) cancelRefreshRetry()
  }, [state.token, cancelRefreshRetry])
  useEffect(() => cancelRefreshRetry, [cancelRefreshRetry])

  // ------------------------------------------------------------------
  // MFA management (authenticated)
  // ------------------------------------------------------------------

  const disableMfa = useCallback(
    async (currentPassword: string, code?: string, recoveryCode?: string): Promise<MfaDisableResponse> => {
      const response = await api.disableMfa(currentPassword, code, recoveryCode)
      setAccessToken(response.token)
      dispatch({
        type: 'LOGIN_SUCCESS',
        payload: {
          staff: response.data.staff,
          session: enrichSession(response.data.session, response.data.staff.role, true),
          token: response.token,
        },
      })
      toast.success(adminText("Two-factor authentication disabled"))
      return response
    },
    [],
  )

  const generateRecoveryCodes = useCallback(
    (currentPassword: string, code: string): Promise<GenerateRecoveryCodesResponse> =>
      api.generateRecoveryCodes(currentPassword, code),
    [],
  )

  // ------------------------------------------------------------------
  // Context value
  // ------------------------------------------------------------------

  const value: AuthContextValue = {
    ...state,
    login,
    logout,
    verifyMfa,
    startMfaEnrollment,
    confirmMfaEnrollment,
    refreshToken,
    retryRestore,
    clearMfaState,
    disableMfa,
    generateRecoveryCodes,
    otpauthUrl: mfaEnrollState.otpauthUrl,
    secret: mfaEnrollState.secret,
    recoveryCodes: mfaEnrollState.recoveryCodes,
    enrollError: mfaEnrollState.enrollError,
    mfaEnrollComplete,
    clearMfaEnrollState,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
