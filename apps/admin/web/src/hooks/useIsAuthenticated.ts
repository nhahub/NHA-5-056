/**
 * src/hooks/useIsAuthenticated.ts
 * ------------------------------------------------------------------
 * Hook to check if user is authenticated
 */

import { useAuth } from '@/hooks/useAuth'

/**
 * Hook to check if user is authenticated
 * Returns: { isAuth: boolean, isLoading: boolean }
 */
export function useIsAuthenticated() {
  const { user, token, isLoading } = useAuth()
  return {
    isAuth: !!user && !!token,
    isLoading,
  }
}