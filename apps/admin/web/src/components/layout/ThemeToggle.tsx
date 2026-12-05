import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/ThemeToggle.tsx
 * ------------------------------------------------------------------
 * Light/dark switch for the console shell. State lives in <html class="dark">
 * and is persisted in localStorage (see lib/theme.ts).
 */

import { Moon, Sun } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

interface ThemeToggleProps {
  className?: string
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { text: adminText } = useAdminTextLocale()

  const { theme, toggleTheme } = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('rounded-full', className)}
      onClick={toggleTheme}
      aria-label={adminText("Switch to {p0} theme", {p0: adminText(next)})}
      title={adminText("Switch to {p0} theme", {p0: adminText(next)})}
    >
      {theme === 'dark' ? (
        <Sun aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4" />
      )}
    </Button>
  )
}
