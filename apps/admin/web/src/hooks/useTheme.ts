/**
 * src/hooks/useTheme.ts
 * ------------------------------------------------------------------
 * Reads, toggles and persists the light/dark theme (see lib/theme.ts).
 */

import { useCallback, useEffect, useState } from 'react'

import {
  applyTheme,
  getStoredTheme,
  resolveInitialTheme,
  setStoredTheme,
  type Theme,
} from '@/lib/theme'

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(() => resolveInitialTheme())

  // Keep <html> in sync with the state.
  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Follow the OS preference — but only until the user picks a theme explicitly.
  useEffect(() => {
    if (getStoredTheme() || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setThemeState(query.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const setTheme = useCallback((next: Theme) => {
    setStoredTheme(next)
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark'
      setStoredTheme(next)
      return next
    })
  }, [])

  return { theme, setTheme, toggleTheme }
}
