/**
 * src/lib/roleIdentity.ts
 * ------------------------------------------------------------------
 * Single source of truth for the role-based visual identity
 * (Owner = GOLD · Super Admin = VIOLET · Admin = BLUE).
 *
 * The colours are design tokens in `styles/colors.css` (`--role-*`) and are
 * mapped to Tailwind utilities in `styles/theme.css`. Every identity surface —
 * badges, avatars, chips, staff tables, profile cards — must use these helpers
 * so the treatment stays consistent and readable in Light and Dark themes.
 *
 * Visual only: nothing here changes roles, permissions, accounts or auth logic.
 */

import { cn } from '@/lib/utils'
import type { StaffRole } from '@/types/enums'

interface RoleClassSet {
  /** Role pill/badge (sizing comes from the Badge base). */
  badge: string
  /** Initials avatar — role-tinted well with a matching ring. */
  avatar: string
  /** Role accent used for text/icons. */
  accent: string
  /** Larger identity chip/card tint. */
  chip: string
  /** Solid role rule — a thin accent bar for identity headers. */
  rule: string
  /** Soft role wash painted behind identity hero cards (over the card surface). */
  hero: string
}

const ROLE_CLASSES: Record<StaffRole, RoleClassSet> = {
  owner: {
    badge: 'border-role-owner-border bg-role-owner-surface text-role-owner-foreground',
    avatar: 'bg-role-owner-surface text-role-owner-foreground ring-1 ring-role-owner-border',
    accent: 'text-role-owner',
    chip: 'border-role-owner-border bg-role-owner-surface text-role-owner-foreground',
    rule: 'bg-role-owner',
    hero: 'bg-[linear-gradient(135deg,var(--role-owner-surface),transparent_65%)]',
  },
  'super-admin': {
    badge:
      'border-role-super-admin-border bg-role-super-admin-surface text-role-super-admin-foreground',
    avatar:
      'bg-role-super-admin-surface text-role-super-admin-foreground ring-1 ring-role-super-admin-border',
    accent: 'text-role-super-admin',
    chip: 'border-role-super-admin-border bg-role-super-admin-surface text-role-super-admin-foreground',
    rule: 'bg-role-super-admin',
    hero: 'bg-[linear-gradient(135deg,var(--role-super-admin-surface),transparent_65%)]',
  },
  admin: {
    badge: 'border-role-admin-border bg-role-admin-surface text-role-admin-foreground',
    avatar: 'bg-role-admin-surface text-role-admin-foreground ring-1 ring-role-admin-border',
    accent: 'text-role-admin',
    chip: 'border-role-admin-border bg-role-admin-surface text-role-admin-foreground',
    rule: 'bg-role-admin',
    hero: 'bg-[linear-gradient(135deg,var(--role-admin-surface),transparent_65%)]',
  },
}

/** Class list for a role pill/badge. */
export function getRoleBadgeClasses(role: StaffRole, className?: string): string {
  return cn('capitalize', ROLE_CLASSES[role].badge, className)
}

/** Class list for a role-tinted initials avatar. */
export function getRoleAvatarClasses(role: StaffRole, className?: string): string {
  return cn(ROLE_CLASSES[role].avatar, className)
}

/** Role accent text/icon colour. */
export function getRoleAccentClasses(role: StaffRole, className?: string): string {
  return cn(ROLE_CLASSES[role].accent, className)
}

/** Class list for a larger role identity chip/card tint. */
export function getRoleChipClasses(role: StaffRole, className?: string): string {
  return cn(ROLE_CLASSES[role].chip, className)
}

/** Solid role rule — a thin accent bar for identity headers and cards. */
export function getRoleRuleClasses(role: StaffRole, className?: string): string {
  return cn(ROLE_CLASSES[role].rule, className)
}

/** Soft role wash for identity hero cards (paints over the card surface). */
export function getRoleHeroClasses(role: StaffRole, className?: string): string {
  return cn(ROLE_CLASSES[role].hero, className)
}
