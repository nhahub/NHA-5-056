
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/AuthGate.tsx
 * ------------------------------------------------------------------
 * Route protection and the shared entry point for the authentication screens.
 *
 * - `AuthGate` guards the application: it renders the right auth screen while a sign-in is in progress
 *   and sends unauthenticated visitors to /login.
 * - `AuthEntry` is the /login route. It shows the password form, or the two-factor step when the backend
 *   asked for it, and bounces already-authenticated users to the dashboard.
 *
 * Both share `useAuthScreen()` so the two-factor screens can never be skipped or duplicated.
 */

import type { ReactNode } from 'react'
import { Navigate } from 'react-router'

import { LoginPage } from './LoginPage'
import { MfaVerifyForm } from './MfaVerifyForm'
import { MfaEnrollForm } from './MfaEnrollForm'
import { useAuth } from '@/hooks/useAuth'

type AuthScreen = 'boot' | 'login' | 'mfa-verify' | 'mfa-enroll' | null

/**
 * Decide which screen the current auth state must show.
 * Returns null when the user is fully authenticated and may see the app.
 */
function useAuthScreen(): AuthScreen {
  const { user, token, isInitialized, mfaRequired, mfaSetupRequired, mfaEnrollComplete } = useAuth()

  if (!isInitialized) return 'boot'
  // A two-factor code is required to finish signing in.
  if (mfaRequired) return 'mfa-verify'
  // First-time two-factor setup, including the recovery-codes screen shown after confirmation.
  if (mfaSetupRequired || mfaEnrollComplete) return 'mfa-enroll'
  if (!user || !token) return 'login'
  return null
}

function AuthBoot() {
  const { text: adminText } = useAdminTextLocale()

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen w-full items-center justify-center bg-background"
    >
      <div
        aria-hidden="true"
        className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary"
      />
      <span className="sr-only">{adminText("Loading")}</span>
    </div>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-background p-4">{children}</div>
}

interface AuthGateProps {
  children: ReactNode
}

/** Route guard for the authenticated area of the application. */
export function AuthGate({ children }: AuthGateProps) {
  const screen = useAuthScreen()

  if (screen === 'boot') return <AuthBoot />
  if (screen === 'mfa-verify') return <Centered><MfaVerifyForm /></Centered>
  if (screen === 'mfa-enroll') return <Centered><MfaEnrollForm /></Centered>
  if (screen === 'login') return <Navigate to="/login" replace />

  return <>{children}</>
}

/** The /login route. */
export function AuthEntry() {
  const screen = useAuthScreen()

  if (screen === 'boot') return <AuthBoot />
  if (screen === 'mfa-verify') return <Centered><MfaVerifyForm /></Centered>
  if (screen === 'mfa-enroll') return <Centered><MfaEnrollForm /></Centered>
  if (screen === null) return <Navigate to="/" replace />

  return <LoginPage />
}

/** Alias kept for callers that prefer an explicit "protected route" name. */
export function ProtectedRoute({ children }: AuthGateProps) {
  return <AuthGate>{children}</AuthGate>
}
