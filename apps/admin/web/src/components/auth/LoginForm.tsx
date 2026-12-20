
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/LoginForm.tsx
 * ------------------------------------------------------------------
 * Admin sign-in form.
 *
 * - Email and password validation (Zod + react-hook-form)
 * - Real API call through the auth context (no mocked data)
 * - Loading, error and disabled states
 * - Surfaces backend errors: invalid credentials, account lockout, rate limiting
 *
 * On success the backend either creates a session (straight to the dashboard) or asks for a two-factor
 * step; the auth context handles both and the router reacts to the resulting state.
 *
 * The surrounding split-screen shell lives in <LoginPage />; this component owns
 * the form surface only, so it stays reusable and testable on its own.
 */

import { useState, type ReactNode } from 'react'
import { useForm, type UseFormRegisterReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Eye, EyeOff, Loader, Lock, Mail, type LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { useAuth } from '@/hooks/useAuth'
import { SignedOutNotice } from './SignedOutNotice'

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

type LoginFormData = z.infer<typeof loginSchema>

interface FloatingFieldProps {
  id: string
  label: string
  icon: LucideIcon
  /** The spread from `register()` — supplies name / onChange / onBlur / ref. */
  registration: UseFormRegisterReturn
  type?: string
  autoComplete?: string
  disabled?: boolean
  error?: string
  /** Rendered after the label — e.g. the password visibility toggle. */
  trailing?: ReactNode
}

/**
 * Outlined input whose label rests inside the field and lifts into a gap in the
 * top border once focused or filled. The visual behaviour lives in login.css.
 */
function FloatingField({
  id,
  label,
  icon: Icon,
  registration,
  type,
  autoComplete,
  disabled,
  error,
  trailing,
}: FloatingFieldProps) {
  const {text: adminText}=useAdminTextLocale()
  return (
    <div className="space-y-2">
      <div
        className={cn(
          'login-field',
          error && 'login-field--invalid',
          trailing && 'login-field--affix',
        )}
      >
        <Icon aria-hidden="true" className="login-field__icon" />
        <input
          {...registration}
          id={id}
          type={type}
          autoComplete={autoComplete}
          disabled={disabled}
          placeholder=" "
          className="login-field__input"
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <label htmlFor={id} className="login-field__label">
          {label}
        </label>
        {trailing}
      </div>
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-sm text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {adminText(error)}
        </p>
      )}
    </div>
  )
}

export function LoginForm() {
  const { text: adminText } = useAdminTextLocale()

  const [showPassword, setShowPassword] = useState(false)
  const { login, isLoading, error, clearMfaState } = useAuth()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (data: LoginFormData) => {
    clearMfaState()
    await login(data.email, data.password)
  }

  return (
    <div>
      <header className="space-y-2">
        <h1 id="login-title" className="text-[1.75rem] font-semibold tracking-tight text-foreground">{adminText("Admin sign in")}</h1>
        <p className="text-sm text-muted-foreground">{adminText("Enter your credentials to access the Tabibi Go Admin Console")}</p>
      </header>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6" noValidate>
        <SignedOutNotice />
        {error && (
          <div
            role="alert"
            className="animate-fade-in-soft flex items-start gap-2.5 rounded-xl border border-destructive/25 bg-destructive/10 px-3.5 py-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
            <span>{adminText(error)}</span>
          </div>
        )}

        <FloatingField
          id="email"
          label={adminText("Email")}
          icon={Mail}
          type="email"
          autoComplete="email"
          disabled={isLoading}
          error={errors.email?.message}
          registration={register('email')}
        />

        <FloatingField
          id="password"
          label={adminText("Password")}
          icon={Lock}
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          disabled={isLoading}
          error={errors.password?.message}
          registration={register('password')}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="login-field__toggle"
              aria-label={showPassword ? adminText("Hide password") : adminText("Show password")}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
        />

        <Button type="submit" className="login-submit w-full gap-2" disabled={isLoading}>
          {isLoading ? (
            <>
              <Loader className="h-4 w-4 animate-spin" />{adminText("Signing in…")}</>
          ) : (
            adminText("Sign in")
          )}
        </Button>
      </form>
    </div>
  )
}
