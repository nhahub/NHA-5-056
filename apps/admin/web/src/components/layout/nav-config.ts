/**
 * src/components/layout/nav-config.ts
 * ------------------------------------------------------------------
 * The ONE place the console navigation is declared.
 *
 * Every consumer — the dashboard sidebar, the mobile drawer, the command palette,
 * the breadcrumbs and the Home side launcher — reads from here, so a module is
 * never listed twice and a path is never spelled out by hand.
 *
 * Visibility mirrors the real route guards (see src/routes/*.routes.tsx):
 *   · items with no `roles` are open to every admin role
 *   · reconciliation + staff are Owner / Super Admin only
 *   · audit logs is Owner only
 */

import {
  ArrowUpDown,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  FileText,
  FolderTree,
  Home,
  LayoutDashboard,
  Percent,
  Scale,
  Shield,
  Stethoscope,
  UserCheck,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { allowsStaff } from '@/lib/staffPermissions'
import { ROUTES } from '@/routes/paths'
import type { StaffRole } from '@/types/auth'

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** Roles allowed to see the item. Omitted = every admin role. */
  roles?: StaffRole[]
  /** Required backend permission (owner implicitly passes). Supports array = any of these permissions. */
  permission?: string | string[]
  /** Short description used by the command palette. */
  hint?: string
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

const OWNER_SUPER_ADMIN: StaffRole[] = ['owner', 'super-admin']
const OWNER_ONLY: StaffRole[] = ['owner']

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        label: 'Dashboard',
        href: ROUTES.dashboard,
        icon: LayoutDashboard,
        hint: 'Operations overview',
      },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Providers', href: ROUTES.providers, icon: UserCheck, permission: 'provider_applications', hint: 'Applications & assessments' },
      { label: 'Interviews', href: '/interview-workspace', icon: CalendarCheck2, permission: 'interviews', hint: 'Provider interview queue' },
      { label: 'Patients', href: ROUTES.patients, icon: Users, permission: 'patients', hint: 'Identity verifications' },
      { label: 'Verification documents', href: ROUTES.verificationDocuments, icon: BadgeCheck, permission: ['providers', 'patients'], hint: 'What patients and providers upload' },
      { label: 'Bookings', href: ROUTES.bookings, icon: Calendar, permission: 'bookings', hint: 'Home visits & orders' },
      { label: 'Reports & Complaints', href: ROUTES.complaints, icon: Shield, permission: 'feedback' },
      ...(import.meta.env.VITE_COMMUNITY_ENABLED==='true' ? [{ label: 'Community', href: '/community', icon: Users, permission: 'community_view', hint: 'Community reports & moderation' }] : []),
      { label: 'Reviews', href: ROUTES.reviews, icon: FileText, permission: 'feedback' },
    ],
  },
  {
    label: 'Services',
    items: [
      { label: 'Service Catalog', href: ROUTES.services, icon: Stethoscope, permission: 'services', hint: 'Published & draft services' },
      { label: 'Categories', href: ROUTES.servicesCategories, icon: FolderTree, permission: 'services', hint: 'Service categories' },
      { label: 'Service Applications', href: ROUTES.serviceApplications, icon: ClipboardList, permission: 'service_applications', hint: 'Review queue & documents' },
      { label: 'Practical Assessments', href: ROUTES.practicalAssessments, icon: CalendarCheck2, permission: 'practical_exams', hint: 'Schedule & record results' },
    ],
  },
  {
    label: 'Finance',
    items: [
      { label: 'Finance Overview', href: ROUTES.finance.root, icon: CreditCard, permission: ['balance', 'commission', 'reports'] },
      { label: 'Provider Balances', href: ROUTES.finance.balances, icon: Wallet, permission: 'balance' },
      { label: 'Ledger', href: ROUTES.finance.ledger, icon: BookOpen, permission: 'balance' },
      { label: 'Top-ups', href: ROUTES.finance.topups, icon: ArrowUpDown, permission: 'balance' },
      { label: 'Commission', href: ROUTES.finance.commission, icon: Percent, permission: 'commission' },
      {
        label: 'Reconciliation',
        href: ROUTES.finance.reconciliation,
        icon: Scale,
        roles: OWNER_SUPER_ADMIN,
        permission: 'balance',
      },
      { label: 'Reports', href: ROUTES.finance.reports, icon: BarChart3, permission: 'reports' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Staff', href: ROUTES.staff, icon: Shield, roles: OWNER_SUPER_ADMIN },
      { label: 'Audit Logs', href: ROUTES.auditLogs, icon: FileText, roles: OWNER_ONLY },
    ],
  },
]

function hasRequiredPermission(
  role: StaffRole | null | undefined,
  permissions: string[] | undefined,
  required: string | string[] | undefined,
): boolean {
  if (!required || role === 'owner') return true
  if (!permissions) return false
  const list = Array.isArray(required) ? required : [required]
  return list.some((area) => allowsStaff(role,permissions,area))
}

/** Items the given role & permissions may see (the owner sees everything). */
export function filterNavGroups(
  role: StaffRole | null | undefined,
  permissions?: string[],
): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    label: group.label,
    items: group.items.filter(
      (item) =>
        (!item.roles || (role ? item.roles.includes(role) : false)) &&
        hasRequiredPermission(role, permissions, item.permission),
    ),
  })).filter((group) => group.items.length > 0)
}

/** Flat list of the items the given role may see — used by the command palette. */
export function navItemsForRole(
  role: StaffRole | null | undefined,
  permissions?: string[],
): NavItem[] {
  return filterNavGroups(role, permissions).flatMap((group) => group.items)
}

/**
 * The links the top navbar shows on Home: Home, the dashboard overview and the
 * three most-used operational modules. Resolved from NAV_GROUPS so a module is
 * never listed twice and a hidden module is never linked.
 */
export function navbarLinks(
  role: StaffRole | null | undefined,
  permissions?: string[],
): NavItem[] {
  const visible = navItemsForRole(role, permissions)
  const picks = [ROUTES.dashboard, ROUTES.providers, ROUTES.patients, ROUTES.bookings]

  const selected = picks
    .map((href) => visible.find((item) => item.href === href))
    .filter((item): item is NavItem => item !== undefined)

  return [{ label: 'Home', href: ROUTES.root, icon: Home, hint: 'Console overview' }, ...selected]
}

/**
 * The item whose route best matches a pathname (longest prefix wins), used for
 * breadcrumbs. Returns null on Home.
 */
export function findNavItem(pathname: string): { group: string; item: NavItem } | null {
  if (pathname === ROUTES.profile) {
    return {
      group: 'Account',
      item: { label: 'Staff Profile', href: ROUTES.profile, icon: UserRound },
    }
  }

  let best: { group: string; item: NavItem } | null = null

  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
        if (!best || item.href.length > best.item.href.length) best = { group: group.label, item }
      }
    }
  }

  return best
}
