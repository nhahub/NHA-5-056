
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/CommandPalette.tsx
 * ------------------------------------------------------------------
 * Ctrl/Cmd+K jump-to-module palette. Items come from the single nav config so
 * the palette can never drift from the sidebar.
 */

import { useMemo, useState } from 'react'
import { CornerDownLeft, Home, Search } from 'lucide-react'
import { useNavigate } from 'react-router'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAccess } from '@/hooks/useAccess'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/lib/utils'
import { navItemsForRole, type NavItem } from './nav-config'

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const HOME_ITEM: NavItem = {
  label: 'Home',
  href: ROUTES.root,
  icon: Home,
  hint: 'Console overview',
}

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const { text: adminText } = useAdminTextLocale()

  const navigate = useNavigate()
  const { role, permissions } = useAccess()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const items = useMemo(() => {
    const base = [HOME_ITEM, ...navItemsForRole(role, permissions)]
    const needle = query.trim().toLowerCase()
    if (!needle) return base
    return base.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) || adminText(item.label).toLowerCase().includes(needle) ||
        item.href.toLowerCase().includes(needle) ||
        (item.hint?.toLowerCase().includes(needle) ?? false),
    )
  }, [query, role, permissions, adminText])

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setQuery('')
      setActiveIndex(0)
    }
    onOpenChange(nextOpen)
  }

  function go(item: NavItem) {
    handleOpenChange(false)
    navigate(item.href)
  }

  const clampedIndex = items.length > 0 ? Math.min(activeIndex, items.length - 1) : 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="p-0 md:max-w-lg">
        <DialogTitle className="sr-only">{adminText("Command palette")}</DialogTitle>
        <DialogDescription className="sr-only">{adminText("Search the console and jump to a module.")}</DialogDescription>

        <div className="flex items-center gap-2 border-b px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) => Math.min(index + 1, items.length - 1))
              }
              if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              }
              if (event.key === 'Enter' && items[clampedIndex]) {
                event.preventDefault()
                go(items[clampedIndex])
              }
            }}
            placeholder={adminText("Jump to a module…")}
            aria-label={adminText("Search modules")}
            className="h-8 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
          <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline-block">{adminText("Esc")}</kbd>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2" role="listbox" aria-label={adminText("Modules")}>
          {items.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">{adminText("No modules match.")}</li>
          )}
          {items.map((item, index) => {
            const Icon = item.icon
            const isSelected = index === clampedIndex
            return (
              <li key={item.href} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => go(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-sm transition-colors',
                    isSelected ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-muted',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{adminText(item.label)}</span>
                    {item.hint && (
                      <span className="block truncate text-xs text-muted-foreground">{adminText(item.hint)}</span>
                    )}
                  </span>
                  {isSelected && (
                    <CornerDownLeft className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
