/**
 * src/components/auth/signedOutMessage.ts
 * ------------------------------------------------------------------
 * The explanation shown on the sign-in screen for each reason a session ended (AuthContext.signedOutReason).
 */

type AdminText = (key: string, params?: Record<string, string | number>) => string

/** The explanation for a sign-out reason, or null when there is nothing to say. */
export function signedOutMessage(reason: string | null, adminText: AdminText): string | null {
  switch (reason) {
    case 'SESSION_IDLE':
      return adminText('You were signed out after a period without activity. Sign in again.')
    case 'SESSION_MAX_LENGTH':
      return adminText('Your session reached its maximum length. Sign in again.')
    case 'SESSION_REUSED':
      return adminText('For your safety, your session was ended because this sign-in was used from another place. Sign in again.')
    case 'SESSION_PASSWORD_CHANGED':
      return adminText('Your password was changed. Sign in with the new password.')
    case 'SESSION_MFA_REQUIRED':
      return adminText('Two-factor authentication must be set up for your account. Sign in to set it up.')
    case 'STAFF_INACTIVE':
      return adminText('This account is no longer active.')
    case 'ORIGIN_NOT_ALLOWED':
      return adminText("This address can't keep you signed in. Open the admin from an address listed in CORS_ORIGINS of the Admin API.")
    case 'COOKIE_MISSING':
      return adminText('Your browser did not keep your sign-in. Sign in again, and make sure cookies are allowed for this site.')
    case 'SESSION_ENDED':
      return adminText('Your session has ended. Sign in again.')
    default:
      return null
  }
}
