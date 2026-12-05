/**
 * src/hooks/useAuth.ts
 * ------------------------------------------------------------------
 * Hook to access the authentication context.
 *
 * Usage:
 *   const { user, session, login, logout } = useAuth()
 */

import { useContext } from 'react'
import { AuthContext } from '@/contexts/AuthContext.types'

/**
 * Hook to access the authentication context.
 * Throws an error if used outside of an AuthProvider.
 *
 * @returns {AuthContextValue} The authentication context value
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}