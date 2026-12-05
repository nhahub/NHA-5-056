
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/MfaVerifyForm.tsx
 * ------------------------------------------------------------------
 * Second login step for accounts with two-factor authentication already enabled.
 *
 * - Six-digit TOTP input (auto-advance, backspace, paste)
 * - Fallback to a single-use recovery code
 * - Countdown for the 5-minute challenge window (backend MFA.challengeMinutes)
 * - Duplicate submissions are prevented while a request is in flight
 * - Clear way back to the password step when the challenge has expired
 *
 * NB: this screen never shows a QR code — enrollment is a separate flow (see MfaEnrollForm).
 */

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, KeyRound, Loader, ShieldCheck, Timer } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

import { useAuth } from '@/hooks/useAuth'

const CODE_LENGTH = 6
const CHALLENGE_SECONDS = 300 // MFA.challengeMinutes = 5

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function MfaVerifyForm() {
  const { text: adminText } = useAdminTextLocale()

  const { verifyMfa, isLoading, error, clearMfaState } = useAuth()

  const [mode, setMode] = useState<'totp' | 'recovery'>('totp')
  const [digits, setDigits] = useState<string[]>(() => Array<string>(CODE_LENGTH).fill(''))
  const [recoveryCode, setRecoveryCode] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState(CHALLENGE_SECONDS)

  const inputs = useRef<Array<HTMLInputElement | null>>([])

  const expired = timeLeft <= 0
  const message = localError || error

  useEffect(() => {
    if (expired) return
    const id = setInterval(() => setTimeLeft((value) => (value > 0 ? value - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [expired])

  const setDigit = (index: number, value: string) => {
    setDigits((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
    setLocalError(null)
  }

  const handleChange = (index: number, raw: string) => {
    const value = raw.replace(/\D/g, '')
    if (!value) {
      setDigit(index, '')
      return
    }
    // Tolerate several digits at once (fast typing / paste into one box).
    setDigits((prev) => {
      const next = [...prev]
      for (let i = 0; i < value.length && index + i < CODE_LENGTH; i += 1) next[index + i] = value[i]
      return next
    })
    setLocalError(null)
    inputs.current[Math.min(index + value.length, CODE_LENGTH - 1)]?.focus()
  }

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, CODE_LENGTH)
    if (!text) return
    event.preventDefault()
    const next = Array<string>(CODE_LENGTH).fill('')
    for (let i = 0; i < text.length; i += 1) next[i] = text[i]
    setDigits(next)
    setLocalError(null)
    inputs.current[Math.min(text.length, CODE_LENGTH - 1)]?.focus()
  }

  const switchMode = (next: 'totp' | 'recovery') => {
    setMode(next)
    setLocalError(null)
    setDigits(Array<string>(CODE_LENGTH).fill(''))
    setRecoveryCode('')
    if (next === 'totp') inputs.current[0]?.focus()
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isLoading || expired) return

    if (mode === 'totp') {
      const code = digits.join('')
      if (!/^\d{6}$/.test(code)) {
        setLocalError('Enter the 6-digit code from your authenticator app')
        return
      }
      await verifyMfa({ code })
    } else {
      const value = recoveryCode.trim()
      if (value.length < 6) {
        setLocalError('Enter one of the recovery codes you saved earlier')
        return
      }
      await verifyMfa({ recoveryCode: value })
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle level={1} className="flex items-center gap-2 text-2xl">
          <KeyRound className="h-6 w-6" />{adminText("Two-factor authentication")}</CardTitle>
        <CardDescription>
          {mode === 'totp'
            ? adminText("Enter the 6-digit code from your authenticator app to finish signing in")
            : adminText("Enter one of the recovery codes you saved when you enabled two-factor authentication")}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {!expired && (
          <div className="mb-6 flex items-center justify-center gap-2">
            <Timer className="h-4 w-4 text-muted-foreground" />
            <span className={`text-sm font-medium ${timeLeft <= 60 ? 'text-destructive' : 'text-muted-foreground'}`}>{adminText("Code expires in") + " "}{formatTime(timeLeft)}
            </span>
          </div>
        )}

        {expired ? (
          <div className="space-y-4 text-center">
            <div
              role="alert"
              className="flex items-start justify-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{adminText("This verification session has expired for security reasons. Please sign in again.")}</span>
            </div>
            <Button className="w-full" onClick={clearMfaState}>{adminText("Back to sign in")}</Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {message && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{adminText(message)}</span>
              </div>
            )}

            {mode === 'totp' ? (
              <div className="flex justify-center gap-2">
                {digits.map((digit, index) => (
                  <Input
                    key={index}
                    ref={(el) => {
                      inputs.current[index] = el
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={1}
                    value={digit}
                    onChange={(event) => handleChange(index, event.target.value)}
                    onKeyDown={(event) => handleKeyDown(index, event)}
                    onPaste={handlePaste}
                    disabled={isLoading}
                    aria-label={adminText("Digit {p0}", {p0: String(index + 1)})}
                    className="h-12 w-12 text-center text-xl font-bold tracking-wider"
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="recoveryCode">{adminText("Recovery code")}</Label>
                <Input
                  id="recoveryCode"
                  type="text"
                  value={recoveryCode}
                  onChange={(event) => {
                    setRecoveryCode(event.target.value)
                    setLocalError(null)
                  }}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  disabled={isLoading}
                  className="font-mono tracking-wider"
                />
              </div>
            )}

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader className="mr-2 h-4 w-4 animate-spin" />{adminText("Verifying…")}</>
              ) : (
                <>
                  <ShieldCheck className="mr-2 h-4 w-4" />{adminText("Verify")}</>
              )}
            </Button>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                className="text-primary underline-offset-4 hover:underline"
                onClick={() => switchMode(mode === 'totp' ? 'recovery' : 'totp')}
                disabled={isLoading}
              >
                {mode === 'totp' ? adminText("Use a recovery code") : adminText("Use an authenticator code")}
              </button>
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:underline"
                onClick={clearMfaState}
                disabled={isLoading}
              >{adminText("Back to sign in")}</button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
