/**
 * src/components/auth/guards.tsx
 * ------------------------------------------------------------------
 * Declarative access guards for protected routes.
 *
 * Both guards assume they render inside the authenticated area (AuthGate already ran), so a denial
 * sends the user back to the dashboard rather than to the login screen.
 */

import type { ReactNode } from 'react'
import { Navigate } from 'react-router'

import { useAccess } from '@/hooks/useAccess'
import type { StaffRole } from '@/types/auth'

interface RequireRoleProps {
  roles: StaffRole[]
  children: ReactNode
}

/** Render `children` only when the staff holds one of `roles`. */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { hasRole } = useAccess()
  if (!hasRole(roles)) return <Navigate to="/" replace />
  return <>{children}</>
}

interface RequirePermissionProps {
  permission: string
  children: ReactNode
}

/** Render `children` only when the staff has (or implicitly owns) `permission`. */
export function RequirePermission({ permission, children }: RequirePermissionProps) {
  const { hasPermission } = useAccess()
  if (!hasPermission(permission)) return <Navigate to="/" replace />
  return <>{children}</>
}
