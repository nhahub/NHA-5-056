
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/SectionCard.tsx
 * ------------------------------------------------------------------
 * Generic section card component used across dashboard sections.
 */

import { AlertCircle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface SectionCardProps {
  title: string
  description: string
  icon: React.ElementType
  loading?: boolean
  error?: string
  children?: React.ReactNode
  className?: string
}

export function SectionCard({
  title,
  description,
  icon: Icon,
  loading,
  error,
  children,
  className,
}: SectionCardProps) {
  const { text: adminText } = useAdminTextLocale()

  if (loading) {
    return (
      <Card className={cn(className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Icon className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-5 w-32" />
          </CardTitle>
          <CardDescription>
            <Skeleton className="h-4 w-48" />
          </CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card className={cn(className)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            {title}
          </CardTitle>
          <CardDescription>{adminText("Error loading") + " "}{title.toLowerCase()}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  return (
    <Card className={cn(className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-muted-foreground" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children && <CardContent>{children}</CardContent>}
    </Card>
  )
}

/**
 * Count item with badge display
 */
export function CountBadge({
  count,
  label,
  variant = 'default',
  size = 'lg',
  className,
}: {
  count: number | string
  label: string
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info'
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const displayCount = typeof count === 'number' ? count.toLocaleString() : count

  return (
    <div className={cn('flex flex-col items-center gap-1', className)}>
      <Badge variant={variant} className={cn('px-3 py-1.5', size === 'lg' && 'text-base', size === 'sm' && 'text-xs')}>
        {displayCount}
      </Badge>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}