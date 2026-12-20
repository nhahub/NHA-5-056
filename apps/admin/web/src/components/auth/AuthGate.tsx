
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

import { useEffect, type ReactNode } from 'react'
import { Navigate } from 'react-router'
import { RefreshCw, ServerOff } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { LoginPage } from './LoginPage'
import { MfaVerifyForm } from './MfaVerifyForm'
import { MfaEnrollForm } from './MfaEnrollForm'
import { useAuth } from '@/hooks/useAuth'

type AuthScreen = 'boot' | 'unavailable' | 'login' | 'mfa-verify' | 'mfa-enroll' | null

// While the "can't reach the server" screen is open, the session is checked again this often by itself
const UNAVAILABLE_RETRY_MS = 10 * 1000

/**
 * Decide which screen the current auth state must show.
 * Returns null when the user is fully authenticated and may see the app.
 */
function useAuthScreen(): AuthScreen {
  const { user, token, isInitialized, restoreFailed, mfaRequired, mfaSetupRequired, mfaEnrollComplete } = useAuth()

  if (!isInitialized) return 'boot'
  // The server did not answer on page load: the sign-in may still be valid, so do not show the sign-in form.
  if (restoreFailed) return 'unavailable'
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

/** Page load could not check the session because the server did not answer. Retries by itself and on demand. */
function AuthUnavailable() {
  const { text: adminText } = useAdminTextLocale()
  const { retryRestore } = useAuth()

  useEffect(() => {
    const id = setTimeout(retryRestore, UNAVAILABLE_RETRY_MS)
    const onOnline = () => retryRestore()
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(id)
      window.removeEventListener('online', onOnline)
    }
  }, [retryRestore])

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-4">
      <div role="alert" className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6 text-center shadow-sm">
        <ServerOff className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-lg font-semibold text-foreground">{adminText("Can't reach the server")}</h1>
        <p className="text-sm text-muted-foreground">{adminText("Your sign-in could not be checked because the Admin API did not answer. It may be restarting. This page tries again by itself.")}</p>
        <Button type="button" className="w-full gap-2" onClick={retryRestore}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {adminText("Try again")}
        </Button>
      </div>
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
  if (screen === 'unavailable') return <AuthUnavailable />
  if (screen === 'mfa-verify') return <Centered><MfaVerifyForm /></Centered>
  if (screen === 'mfa-enroll') return <Centered><MfaEnrollForm /></Centered>
  if (screen === 'login') return <Navigate to="/login" replace />

  return <>{children}</>
}

/** The /login route. */
export function AuthEntry() {
  const screen = useAuthScreen()

  if (screen === 'boot') return <AuthBoot />
  if (screen === 'unavailable') return <AuthUnavailable />
  if (screen === 'mfa-verify') return <Centered><MfaVerifyForm /></Centered>
  if (screen === 'mfa-enroll') return <Centered><MfaEnrollForm /></Centered>
  if (screen === null) return <Navigate to="/" replace />

  return <LoginPage />
}

/** Alias kept for callers that prefer an explicit "protected route" name. */
export function ProtectedRoute({ children }: AuthGateProps) {
  return <AuthGate>{children}</AuthGate>
}
