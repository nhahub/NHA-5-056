
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/RoleBadge.tsx
 * ------------------------------------------------------------------
 * Role-based visual identity badge for staff display.
 *
 * Owner = GOLD · Super Admin = VIOLET · Admin = BLUE. Colours come from the
 * shared role design tokens (`@/lib/roleIdentity`) so the badge matches every
 * other role surface and stays readable in both themes.
 */

import { Crown, Shield, ShieldCheck, type LucideIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { getRoleBadgeClasses } from '@/lib/roleIdentity'
import { cn } from '@/lib/utils'
import { ROLE_LABELS } from '@/types/enums'
import type { StaffRole } from '@/types/auth'

interface RoleBadgeProps {
  role: StaffRole
  className?: string
}

const ROLE_ICONS: Record<StaffRole, LucideIcon> = {
  owner: Crown,
  'super-admin': ShieldCheck,
  admin: Shield,
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  const { text: adminText } = useAdminTextLocale()

  const Icon = ROLE_ICONS[role]

  return (
    <Badge variant="outline" className={cn('gap-1.5 font-medium', getRoleBadgeClasses(role), className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {adminText(ROLE_LABELS[role])}
    </Badge>
  )
}
