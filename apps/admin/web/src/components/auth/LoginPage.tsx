
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/auth/LoginPage.tsx
 * ------------------------------------------------------------------
 * The /login screen — a seamless split-screen composition in which the hero
 * photograph dissolves into the page and the sign-in form rests on a soft
 * ambient glow, so the two read as one surface rather than two panels.
 *
 * Presentation only: the form itself (validation, the real API call and the
 * two-factor hand-off) lives in <LoginForm /> and is unchanged.
 *
 * The layout is described in src/styles/login.css.
 */

import { ShieldCheck } from 'lucide-react'

import { BrandLockup } from '@/components/layout/BrandMark'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { LoginForm } from './LoginForm'

export function LoginPage() {
  const { text: adminText, locale, toggleLocale } = useAdminTextLocale()

  return (
    <div className="login-page">
      <div className="login-page__topbar">
        <button type="button" onClick={toggleLocale} className="rounded-full border px-3 py-1 text-sm bg-background text-foreground" lang={locale === "ar" ? "en" : "ar"}>{locale === "ar" ? "English" : "العربية"}</button>
        <ThemeToggle className="login-page__theme-toggle" />
      </div>

      {/* Decorative: the photograph and its blend overlays carry no content. */}
      <div className="login-page__hero" aria-hidden="true">
        <img className="login-page__hero-img" src="/login-hero.jpg" alt="" decoding="async" />
        <div className="login-page__hero-veil" />
      </div>

      <main className="login-page__content">
        <div className="login-page__form-col">
          {/* Ambient bloom that welds the form to the photograph behind it. */}
          <div className="login-page__glow" aria-hidden="true" />

          <section className="login-page__panel animate-rise-in" aria-labelledby="login-title">
            <BrandLockup className="mb-9" />
            <LoginForm />
            <p className="login-page__note">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{adminText("Secured with two-factor authentication")}</p>
          </section>
        </div>
      </main>
    </div>
  )
}
