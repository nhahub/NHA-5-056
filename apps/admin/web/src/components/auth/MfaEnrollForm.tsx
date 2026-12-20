
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/MfaEnrollForm.tsx
 * ------------------------------------------------------------------
 * First-time two-factor enrollment, shown when the backend answers `mfaSetupRequired`
 * (mandatory for the owner and super-admin roles).
 *
 * Flow: POST /auth/mfa/enroll/start -> show the real QR code + manual key -> the user scans it in
 * Google Authenticator -> POST /auth/mfa/enroll/confirm with the first 6-digit code -> a session is
 * created and the one-time recovery codes are displayed.
 *
 * The enrollment window (MFA.setupMinutes = 10) is shown as a countdown; once it lapses the step token
 * is dead, so the only way forward is to sign in again.
 */

import { useEffect, useRef, useState } from 'react'
import { AlertCircle, AlertTriangle, Clock, Copy, CopyCheck, KeyRound, Loader, ShieldCheck } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'

import { useAuth } from '@/hooks/useAuth'

const SETUP_SECONDS = 600 // MFA.setupMinutes = 10

function formatTimeLeft(seconds: number) {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

export function MfaEnrollForm() {
  const { text: adminText } = useAdminTextLocale()

  const {
    startMfaEnrollment,
    confirmMfaEnrollment,
    isLoading,
    error,
    clearMfaEnrollState,
    clearMfaState,
    otpauthUrl,
    secret,
    recoveryCodes,
    mfaSetupRequired,
    mfaEnrollComplete,
    enrollError,
  } = useAuth()

  const [code, setCode] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState(SETUP_SECONDS)
  const [copied, setCopied] = useState<'secret' | 'codes' | null>(null)

  const hasStartedRef = useRef(false)

  const expired = timeLeft <= 0 && !mfaEnrollComplete
  const loadingKey = isLoading && !otpauthUrl && !secret
  const message = localError || enrollError || error

  // Request a fresh setup key exactly once when this step becomes active.
  useEffect(() => {
    if (mfaSetupRequired && !hasStartedRef.current) {
      hasStartedRef.current = true
      void startMfaEnrollment()
    }
  }, [mfaSetupRequired, startMfaEnrollment])

  // 10-minute countdown for the enrollment window.
  useEffect(() => {
    if (mfaEnrollComplete || expired) return
    const id = setInterval(() => setTimeLeft((value) => (value > 0 ? value - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [mfaEnrollComplete, expired])

  const copy = (text: string, kind: 'secret' | 'codes') => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(kind)
      setTimeout(() => setCopied(null), 2000)
    })
  }

  const handleNewKey = () => {
    setCode('')
    setLocalError(null)
    setTimeLeft(SETUP_SECONDS)
    void startMfaEnrollment()
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isLoading || expired) return
    if (!/^\d{6}$/.test(code)) {
      setLocalError('Enter the 6-digit code shown in your authenticator app')
      return
    }
    await confirmMfaEnrollment(code)
  }

  // ---- Recovery codes (shown once, right after a successful enrollment) ----

  if (mfaEnrollComplete && recoveryCodes.length > 0) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <ShieldCheck className="h-6 w-6 text-success-foreground" />{adminText("Two-factor enabled")}</CardTitle>
          <CardDescription>{adminText("Save your recovery codes — they are shown only once")}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-start gap-2 rounded-md border border-warning/50 bg-warning p-4 text-sm text-warning-foreground">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <p>
              <strong>{adminText("Important:")}</strong>{" " + adminText("each code can be used once to sign in if you lose your authenticator device. Store them somewhere safe.")}</p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{adminText("Recovery codes")}</Label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => copy(recoveryCodes.join('\n'), 'codes')}
              >
                {copied === 'codes' ? <CopyCheck className="h-4 w-4 text-success-foreground" /> : <Copy className="h-4 w-4" />}{adminText("Copy all")}</Button>
            </div>
            <div className="grid gap-2">
              {recoveryCodes.map((recoveryCode) => (
                <code
                  key={recoveryCode}
                  className="rounded-md bg-muted/50 p-2 text-center font-mono text-sm tracking-wider"
                >
                  {recoveryCode}
                </code>
              ))}
            </div>
          </div>
        </CardContent>

        <CardFooter>
          <Button className="w-full" onClick={clearMfaEnrollState}>{adminText("Continue to dashboard")}</Button>
        </CardFooter>
      </Card>
    )
  }

  // ---- Enrollment window expired ----

  if (expired) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl text-destructive">
            <AlertCircle className="h-6 w-6" />{adminText("Setup expired")}</CardTitle>
          <CardDescription>{adminText("The 10-minute enrollment window has closed")}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{adminText("For security reasons the setup key is no longer valid. Please sign in again to restart two-factor enrollment.")}</p>
        </CardContent>
        <CardFooter>
          <Button variant="outline" className="w-full" onClick={clearMfaState}>{adminText("Back to sign in")}</Button>
        </CardFooter>
      </Card>
    )
  }

  // ---- Main enrollment step ----

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-2xl">
          <KeyRound className="h-6 w-6" />{adminText("Set up two-factor authentication")}</CardTitle>
        <CardDescription className="flex items-center justify-between">
          <span>{adminText("Scan the QR code with Google Authenticator")}</span>
          <span className="flex items-center gap-1 font-mono text-sm tabular-nums">
            <Clock className="h-3.5 w-3.5" />
            {formatTimeLeft(timeLeft)}
          </span>
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {loadingKey && (
          <div className="flex items-center justify-center py-8">
            <Loader className="h-8 w-8 animate-spin text-primary" />
            <span className="sr-only">{adminText("Preparing your setup key…")}</span>
          </div>
        )}

        {message && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{adminText(message)}</span>
          </div>
        )}

        {otpauthUrl && (
          <div className="space-y-3 text-center">
            <Label>{adminText("Scan QR code")}</Label>
            <div className="inline-block rounded-lg bg-white p-4">
              <QRCodeSVG value={otpauthUrl} size={192} level="M" marginSize={0} bgColor="#ffffff" fgColor="#000000" />
            </div>
            <p className="text-xs text-muted-foreground">{adminText("Open Google Authenticator, tap +, and scan this code.")}</p>
          </div>
        )}

        {secret && (
          <div className="space-y-2">
            <Label htmlFor="manual-key">{adminText("Or enter this setup key manually")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="manual-key"
                value={secret}
                readOnly
                className="flex-1 font-mono text-sm tracking-wider"
                aria-label={adminText("Two-factor setup key for manual entry")}
              />
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={() => copy(secret, 'secret')}
                aria-label={copied === 'secret' ? adminText("Copied") : adminText("Copy setup key")}
              >
                {copied === 'secret' ? <CopyCheck className="h-4 w-4 text-success-foreground" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        )}

        {(otpauthUrl || secret) && (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="code">{adminText("Enter the 6-digit code from the app")}</Label>
              <Input
                id="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  setLocalError(null)
                }}
                disabled={isLoading}
                placeholder="000000"
                className="text-center font-mono text-lg tracking-[0.3em]"
              />
              <p className="text-xs text-muted-foreground">{adminText("The code refreshes every 30 seconds.")}</p>
            </div>

            <Button type="submit" className="w-full" disabled={isLoading || code.length !== 6}>
              {isLoading ? (
                <>
                  <Loader className="mr-2 h-4 w-4 animate-spin" />{adminText("Verifying…")}</>
              ) : (
                adminText("Enable two-factor authentication")
              )}
            </Button>
          </form>
        )}
      </CardContent>

      <CardFooter className="justify-between border-t pt-4">
        <Button type="button" variant="ghost" size="sm" onClick={handleNewKey} disabled={isLoading}>{adminText("New setup key")}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={clearMfaState} disabled={isLoading}>{adminText("Back to sign in")}</Button>
      </CardFooter>
    </Card>
  )
}
