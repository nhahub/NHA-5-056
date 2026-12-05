/**
 * src/lib/theme.ts
 * ------------------------------------------------------------------
 * Light/dark theme resolution and persistence for the console.
 *
 * The theme is expressed as a `dark` class on <html> — the same hook colors.css
 * and the `dark` custom variant in index.css expect. The user's explicit choice
 * is persisted in localStorage and otherwise falls back to the OS preference.
 */

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'tabibi-go-console-theme'

/** The persisted theme, or null when the user never made an explicit choice. */
export function getStoredTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    // Storage can be unavailable (private mode / blocked cookies).
    return null
  }
}

/** Persist the user's explicit choice. */
export function setStoredTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Ignore: the theme still applies for the current session.
  }
}

/** The operating system preference, defaulting to light. */
export function getSystemTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/** Stored choice first, then the system preference. */
export function resolveInitialTheme(): Theme {
  return getStoredTheme() ?? getSystemTheme()
}

/** Reflect the theme on <html> so every token in colors.css resolves. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
}
