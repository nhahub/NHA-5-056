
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
 * The access token never touches persistent storage: on reload it is re-issued by the backend from the
 * HttpOnly refresh cookie. See api/docs/AUTHENTICATION-FLOW.md (section 18).
 */

import { useEffect, useReducer, useRef, useCallback, useState } from 'react'
import { toast } from 'sonner'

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
} from '@/lib/api'

import { AuthContext, type AuthContextValue, type AuthProviderProps } from './AuthContext.types'

// How often the in-memory access token is renewed while signed in. Access tokens last 5 minutes
// (SESSION_POLICY), so refreshing every 4 minutes keeps a comfortable margin.
const REFRESH_INTERVAL_MS = 4 * 60 * 1000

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
  | { type: 'LOGOUT' }
  | { type: 'TOKEN_REFRESH'; payload: { staff: Staff; session: SessionInfo; token: string } }
  | { type: 'RESTORE_DONE' }
  | { type: 'CLEAR_AUTH' }

// ------------------------------------------------------------------
// Reducer
// ------------------------------------------------------------------

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'LOGIN_START':
      return { ...state, isLoading: true, error: null }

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
      return { ...initialState, isInitialized: true }

    case 'TOKEN_REFRESH':
      return {
        ...state,
        token: action.payload.token,
        user: action.payload.staff,
        session: action.payload.session,
      }

    case 'RESTORE_DONE':
      return { ...state, isInitialized: true }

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

  const [state, dispatch] = useReducer(authReducer, initialState)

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

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAccessToken(null)
      mfaTokenRef.current = null
      dispatch({ type: 'LOGOUT' })
      toast.error(adminText("Your session has expired. Please sign in again."))
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  // ------------------------------------------------------------------
  // Session restoration on page load
  // ------------------------------------------------------------------

  useEffect(() => {
    let active = true

    api
      .refreshToken()
      .then((response) => {
        if (!active) return
        const { staff, session } = response.data
        dispatch({
          type: 'LOGIN_SUCCESS',
          payload: { staff, session: enrichSession(session, staff.role, true), token: response.token },
        })
      })
      .catch(() => {
        // No valid refresh cookie (first visit, expired session, ...): stay signed out.
      })
      .finally(() => {
        if (active) dispatch({ type: 'RESTORE_DONE' })
      })

    return () => {
      active = false
    }
  }, [])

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

  const refreshToken = useCallback(async () => {
    try {
      const response = await api.refreshToken()
      const { staff, session } = response.data
      dispatch({
        type: 'TOKEN_REFRESH',
        payload: { staff, session: enrichSession(session, staff.role, false), token: response.token },
      })
    } catch {
      setAccessToken(null)
      dispatch({ type: 'LOGOUT' })
    }
  }, [])

  // Keep an always-fresh reference so the interval never needs to depend on the callback identity.
  const refreshTokenRef = useRef(refreshToken)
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
