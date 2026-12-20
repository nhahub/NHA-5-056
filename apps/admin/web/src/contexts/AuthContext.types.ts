/**
 * src/contexts/AuthContext.types.ts
 * ------------------------------------------------------------------
 * Types and context definition for authentication.
 * This file is kept separate from the provider to avoid Fast Refresh issues.
 */

import { createContext, type ReactNode } from 'react'
import type { AuthState, Staff, SessionInfo, MfaEnrollState, GenerateRecoveryCodesResponse, MfaDisableResponse } from '@/types/auth'

// ------------------------------------------------------------------
// Auth State
// ------------------------------------------------------------------

export type { AuthState, Staff, SessionInfo, MfaEnrollState }

// ------------------------------------------------------------------
// Context Value
// ------------------------------------------------------------------

export interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /**
   * Completes the second login step. Pass exactly one of `code` (6-digit TOTP) or `recoveryCode`.
   */
  verifyMfa: (payload: { code?: string; recoveryCode?: string }) => Promise<void>
  startMfaEnrollment: () => Promise<void>
  confirmMfaEnrollment: (code: string) => Promise<void>
  refreshToken: () => Promise<void>
  /** Check the session again after the server did not answer on page load. */
  retryRestore: () => void
  clearMfaState: () => void
  // MFA enrollment state
  otpauthUrl: string
  secret: string
  recoveryCodes: string[]
  enrollError: string | null
  mfaEnrollComplete: boolean
  clearMfaEnrollState: () => void
  // Additional MFA methods
  disableMfa: (currentPassword: string, code?: string, recoveryCode?: string) => Promise<MfaDisableResponse>
  generateRecoveryCodes: (currentPassword: string, code: string) => Promise<GenerateRecoveryCodesResponse>
}

export interface AuthProviderProps {
  children: ReactNode
}

// ------------------------------------------------------------------
// Context Definition (exported for use in hooks)
// ------------------------------------------------------------------

export const AuthContext = createContext<AuthContextValue | null>(null)
