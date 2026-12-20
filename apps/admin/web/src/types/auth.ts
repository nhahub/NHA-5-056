/**
 * src/types/auth.ts
 * ------------------------------------------------------------------
 * Authentication types matching the Tabibi Go Admin API contracts.
 *
 * These types correspond to the backend endpoints defined in:
 * - controllers/authController.js
 * - services/authService.js
 * - services/sessionService.js
 */

// ------------------------------------------------------------------
// Staff User Types
// ------------------------------------------------------------------

export type StaffRole = 'owner' | 'super-admin' | 'admin'

export interface Staff {
  id: string
  name: string
  email: string
  role: StaffRole
  permissions: string[]
  createdAt: string
  updatedAt: string
  // Only present once the staff has signed in at least once (the field is absent on a brand new account).
  lastLoginAt?: string | null
  mfaEnabled: boolean
  // Derived by the API from the stored `active` flag.
  status: 'active' | 'inactive'
}

// ------------------------------------------------------------------
// Session Types
// ------------------------------------------------------------------

/**
 * Raw session from the database (returned by login, refresh, and other endpoints)
 */
export interface SessionInfo {
  _id: string
  staff: string
  ip: string | null
  userAgent: string | null
  generation: number
  lastUsedAt: string
  createdAt: string
  updatedAt: string
  revokedAt: string | null
}

/**
 * Session with calculated fields (from listMine)
 * These are enriched with endsAt computed from createdAt + role maxHours
 */
export interface SessionWithDetails extends SessionInfo {
  endsAt: string
  current: boolean
}

// ------------------------------------------------------------------
// Token Response Types
// ------------------------------------------------------------------

/**
 * Common data returned after successful authentication
 * Contains the access token, staff info, and session.
 * Refresh token is set in HttpOnly cookie, not returned in JSON body.
 */
export interface TokenResponseData {
  staff: Staff
  session: SessionInfo
}

export interface TokenResponse {
  status: string
  token: string
  data: TokenResponseData
}

export interface RefreshTokenResponse {
  status: string
  token: string
  data: TokenResponseData
}

// ------------------------------------------------------------------
// Authentication Response Types
// ------------------------------------------------------------------

/**
 * Successful login response (no MFA required)
 * POST /auth/login returns { status: 'success', token, data: { staff, session } }
 * refreshToken is set in HttpOnly cookie, not returned in JSON body.
 */
export interface LoginSuccessResponse {
  status: 'success'
  token: string
  data: {
    staff: Staff
    session: SessionInfo
  }
}

/**
 * MFA required response
 * POST /auth/login returns { status: 'success', mfaRequired: true, mfaToken, message }
 * Note: token and session are NOT returned - they come after MFA verification
 */
export interface LoginMfaResponse {
  status: 'success'
  mfaRequired: true
  mfaToken: string
  message: string
}

/**
 * MFA enrollment required response
 * POST /auth/login returns { status: 'success', mfaSetupRequired: true, mfaToken, message }
 */
export interface LoginMfaEnrollResponse {
  status: 'success'
  mfaSetupRequired: true
  mfaToken: string
  message: string
}

/**
 * Union type for login responses
 */
export type LoginResponse = LoginSuccessResponse | LoginMfaResponse | LoginMfaEnrollResponse

// ------------------------------------------------------------------
// MFA Verify Types
// ------------------------------------------------------------------

/**
 * Response from POST /auth/mfa/verify
 * Returns full session data after MFA verification.
 * refreshToken is set in HttpOnly cookie, not returned in JSON body.
 */
export interface MfaVerifyResponse {
  status: 'success'
  token: string
  data: {
    staff: Staff
    session: SessionInfo
  }
}

// ------------------------------------------------------------------
// MFA Enrollment Types
// ------------------------------------------------------------------

export interface MfaEnrollStartResponse {
  status: 'success'
  message: string
  data: {
    secret: string
    otpauthUrl: string
    expiresAt: string
  }
}

export interface MfaEnrollConfirmRequest {
  mfaToken: string
  code: string
}

/**
 * Response from POST /auth/mfa/enroll/confirm
 * Includes recovery codes shown once after successful MFA setup.
 * refreshToken is set in HttpOnly cookie, not returned in JSON body.
 */
export interface MfaEnrollConfirmResponse {
  status: 'success'
  token: string
  data: {
    staff: Staff
    session: SessionInfo
    recoveryCodes: string[]
  }
}

// ------------------------------------------------------------------
// Session Management API Responses
// ------------------------------------------------------------------

export interface GetMeResponse {
  status: 'success'
  data: {
    staff: Staff
  }
}

export interface GetSessionsResponse {
  status: 'success'
  results: number
  data: {
    sessions: SessionWithDetails[]
  }
}

export interface RevokeSessionResponse {
  status: 'success'
  message: string
}

export interface LogoutResponse {
  status: 'success'
  message: string
}

// ------------------------------------------------------------------
// Auth State
// ------------------------------------------------------------------

export interface AuthState {
  user: Staff | null
  session: SessionInfo | null
  token: string | null
  isLoading: boolean
  // False until the first session-restore attempt finishes (page load). Gates the initial spinner.
  isInitialized: boolean
  error: string | null
  mfaToken: string | null
  mfaRequired: boolean
  mfaSetupRequired: boolean
  // Why the last session ended (a server code such as SESSION_IDLE, or COOKIE_MISSING), explained on the sign-in
  // screen. null when there is nothing to explain (first visit, deliberate sign-out).
  signedOutReason: string | null
  // The session could not be checked on page load because the server did not answer: the sign-in may still be valid.
  restoreFailed: boolean
}

// ------------------------------------------------------------------
// Login Form Data
// ------------------------------------------------------------------

export interface LoginFormData {
  email: string
  password: string
}

// ------------------------------------------------------------------
// MFA Verify Request Types
// ------------------------------------------------------------------

export interface MfaVerifyRequest {
  mfaToken: string
  // Exactly one of the two is sent (the backend accepts a code XOR a recovery code).
  code?: string
  recoveryCode?: string
}

// ------------------------------------------------------------------
// API Error Types
// ------------------------------------------------------------------

export interface ApiError {
  status: 'error'
  message: string
  statusCode?: number
}

// ------------------------------------------------------------------
// MFA Status Check Response
// ------------------------------------------------------------------

export interface MfaStatusResponse {
  mfaEnabled: boolean
  required: boolean
  recoveryCodesCount: number
}

// ------------------------------------------------------------------
// MFA Recovery Codes Response
// ------------------------------------------------------------------

/**
 * Response from POST /auth/mfa/recovery-codes
 * Includes new recovery codes after successful re-authentication.
 * No token is returned and the session is untouched (only the codes are replaced).
 */
export interface GenerateRecoveryCodesResponse {
  status: 'success'
  data: {
    recoveryCodes: string[]
  }
}

// ------------------------------------------------------------------
// MFA Enable Types
// ------------------------------------------------------------------

/**
 * Response from POST /auth/mfa/enable
 * Includes recovery codes shown once after enabling MFA with pre-configured TOTP.
 * refreshToken is set in HttpOnly cookie, not returned in JSON body.
 */
export interface MfaEnableResponse {
  status: 'success'
  token: string
  data: {
    staff: Staff
    session: SessionInfo
    recoveryCodes: string[]
  }
}

// ------------------------------------------------------------------
// MFA Disable Types
// ------------------------------------------------------------------

export interface MfaDisableRequest {
  currentPassword: string
  code?: string
  recoveryCode?: string
}

export interface MfaDisableResponse {
  status: 'success'
  token: string
  data: {
    staff: Staff
    session: SessionInfo
  }
}

// ------------------------------------------------------------------
// MFA Enrollment State (for client-side use)
// ------------------------------------------------------------------

export interface MfaEnrollState {
  otpauthUrl: string
  secret: string
  recoveryCodes: string[]
  enrollError: string | null
}
