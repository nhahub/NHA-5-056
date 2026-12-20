import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/SignedOutNotice.tsx
 * ------------------------------------------------------------------
 * On the sign-in screen: why the previous session ended (the code from AuthContext.signedOutReason).
 * Without it a person who was signed out by the idle timeout, a password change or the safety check of the refresh
 * token only saw the sign-in form again, with no idea why.
 */

import { Info } from 'lucide-react'

import { useAuth } from '@/hooks/useAuth'
import { signedOutMessage } from './signedOutMessage'

export function SignedOutNotice() {
  const { text: adminText } = useAdminTextLocale()
  const { signedOutReason } = useAuth()
  const message = signedOutMessage(signedOutReason, adminText)
  if (!message) return null

  return (
    <div
      role="status"
      className="animate-fade-in-soft flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-3 text-sm text-foreground"
    >
      <Info className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
