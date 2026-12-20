/**
 * src/hooks/useDocumentRole.ts
 * ------------------------------------------------------------------
 * Mirrors the signed-in staff role onto <html data-role="…">.
 *
 * The console has no --role-* colour tokens, so this attribute is a styling
 * hook (e.g. `data-[role=owner]:…`) rather than a source of colour values.
 * Values match the backend vocabulary: owner | super-admin | admin.
 */

import { useEffect } from 'react'

import type { StaffRole } from '@/types/auth'

export function useDocumentRole(role: StaffRole | null | undefined): void {
  useEffect(() => {
    const root = document.documentElement
    if (!role) {
      root.removeAttribute('data-role')
      return
    }
    root.setAttribute('data-role', role)
    return () => root.removeAttribute('data-role')
  }, [role])
}
