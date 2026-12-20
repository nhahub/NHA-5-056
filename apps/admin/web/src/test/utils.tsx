/**
 * src/test/utils.tsx
 * ------------------------------------------------------------------
 * Shared test helpers.
 *
 * `renderWithAuth` renders a node inside a stubbed authentication context so the
 * auth screens can be exercised without the real provider or a network call.
 */

import type { ReactElement } from 'react'
import { render, type RenderOptions } from '@testing-library/react'

import { AuthContext, type AuthContextValue } from '@/contexts/AuthContext.types'

/** A complete auth context value with inert defaults; override only what a test needs. */
export function createAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: null,
    session: null,
    token: null,
    isLoading: false,
    isInitialized: true,
    error: null,
    mfaToken: null,
    mfaRequired: false,
    mfaSetupRequired: false,
    signedOutReason: null,
    restoreFailed: false,

    login: async () => {},
    logout: async () => {},
    verifyMfa: async () => {},
    startMfaEnrollment: async () => {},
    confirmMfaEnrollment: async () => {},
    refreshToken: async () => {},
    retryRestore: () => {},
    clearMfaState: () => {},

    otpauthUrl: '',
    secret: '',
    recoveryCodes: [],
    enrollError: null,
    mfaEnrollComplete: false,
    clearMfaEnrollState: () => {},

    disableMfa: () => Promise.reject(new Error('disableMfa is not stubbed for this test')),
    generateRecoveryCodes: () =>
      Promise.reject(new Error('generateRecoveryCodes is not stubbed for this test')),

    ...overrides,
  }
}

interface RenderWithAuthOptions extends Omit<RenderOptions, 'wrapper'> {
  auth?: Partial<AuthContextValue>
}

export function renderWithAuth(ui: ReactElement, { auth, ...options }: RenderWithAuthOptions = {}) {
  const value = createAuthValue(auth)
  return {
    ...render(<AuthContext.Provider value={value}>{ui}</AuthContext.Provider>, options),
    auth: value,
  }
}
