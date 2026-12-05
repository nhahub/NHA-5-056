
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/AppSidebar.tsx
 * ------------------------------------------------------------------
 * Split navigation: a persistent Tabibi icon rail plus a searchable,
 * expandable panel. Width is animated by DashboardLayout; items come from
 * `nav-config`, already filtered for the signed-in role and permissions.
 */

import { useMemo, useState } from 'react'
import {
  ChevronDown,
  Home,
  LogOut,
  PanelLeftClose,
  Search,
  Settings,
} from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router'

import { Button } from '@/components/ui/button'
import { RoleBadge } from '@/features/dashboard/components/RoleBadge'
import { useAuth } from '@/hooks/useAuth'
import { getRoleAvatarClasses } from '@/lib/roleIdentity'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'
import { ROLE_LABELS } from '@/types/enums'

import { BrandLockup, BrandMark } from './BrandMark'
import { filterNavGroups, type NavGroup, type NavItem } from './nav-config'

interface AppSidebarProps {
  collapsed: boolean
  onToggleCollapsed: () => void
  /** Optional per-href badges (e.g. the pending provider applications count). */
  counts?: Record<string, number>
  /** Called after any navigation (used to close the mobile drawer). */
  onNavigate?: () => void
  className?: string
}

interface RailItem {
  group: NavGroup
  item: NavItem
}

function matchesRoute(pathname: string, href: string): boolean {
  const base = href.endsWith('/') && href !== '/' ? href.slice(0, -1) : href
  return pathname === base || (base !== '/' && pathname.startsWith(`${base}/`))
}

function activeItemForPath(groups: NavGroup[], pathname: string): NavItem | null {
  return groups
    .flatMap((group) => group.items)
    .filter((item) => matchesRoute(pathname, item.href))
    .sort((left, right) => right.href.length - left.href.length)[0] ?? null
}

function isGroupActive(group: NavGroup, pathname: string): boolean {
  return group.items.some((item) => matchesRoute(pathname, item.href))
}

function getRailItems(groups: NavGroup[]): RailItem[] {
  return groups.flatMap((group) => {
    const items =
      group.label === 'Services' || group.label === 'Finance' || group.label === 'Administration'
        ? group.items.slice(0, 1)
        : group.items

    return items.map((item) => ({ group, item }))
  })
}

function matchesSearch(value: string, query: string): boolean {
  return value.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())
}

export function AppSidebar({
  collapsed,
  onToggleCollapsed,
  counts,
  onNavigate,
  className,
}: AppSidebarProps) {
  const { text: adminText } = useAdminTextLocale()

  const { user, logout } = useAuth()
  const location = useLocation()
  const groups = filterNavGroups(user?.role, user?.permissions)
  const [query, setQuery] = useState('')
  const [openGroups, setOpenGroups] = useState<string[]>(() =>
    groups.map((group) => group.label),
  )
  const activeItem = activeItemForPath(groups, location.pathname)
  const railItems = getRailItems(groups)
  const initials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() ?? '?'

  const filteredGroups = useMemo(() => {
    const search = query.trim()
    if (!search) return groups

    return groups
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            matchesSearch(item.label, search) || matchesSearch(adminText(item.label), search) ||
            matchesSearch(item.hint ?? '', search) ||
            matchesSearch(group.label, search) || matchesSearch(adminText(group.label), search),
        ),
      }))
      .filter((group) => group.items.length > 0)
  }, [groups, query, adminText])

  const toggleGroup = (label: string) => {
    setOpenGroups((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    )
  }

  const prepareRailNavigation = (label: string) => {
    setQuery('')
    setOpenGroups((current) => (current.includes(label) ? current : [...current, label]))
    onNavigate?.()
  }

  return (
    <div
      className={cn(
        'app-sidebar flex h-full min-w-0 bg-sidebar text-sidebar-foreground',
        className,
      )}
    >
      <div className="sidebar-rail flex w-16 shrink-0 flex-col items-center border-e border-sidebar-border bg-sidebar">
        <button
          type="button"
          onClick={onToggleCollapsed}
          className="mt-3 grid h-10 w-10 place-items-center rounded-xl transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={collapsed ? adminText("Expand navigation panel") : adminText("Collapse navigation panel")}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <BrandMark />
          ) : (
            <PanelLeftClose aria-hidden="true" className="h-4 w-4 text-sidebar-foreground/75" />
          )}
        </button>

        <nav
          aria-label={adminText("Quick navigation")}
          className="mt-6 flex w-full flex-col items-center gap-2 px-2"
        >
          {railItems.map(({ group, item }) => {
            const Icon = item.icon
            const isActive =
              group.label === 'Services' || group.label === 'Finance' || group.label === 'Administration'
                ? isGroupActive(group, location.pathname)
                : activeItem?.href === item.href

            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => prepareRailNavigation(group.label)}
                title={adminText(item.label)}
                aria-label={adminText(item.label)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative grid h-10 w-10 place-items-center rounded-xl text-sidebar-foreground/70 transition-all duration-200 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  isActive && 'bg-sidebar-accent text-primary shadow-sm',
                )}
              >
                {isActive && (
                  <span className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-primary" />
                )}
                <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto flex w-full flex-col items-center gap-2 px-2 pb-3">
          <NavLink
            to={ROUTES.root}
            end
            onClick={onNavigate}
            title={adminText("Home")}
            aria-label={adminText("Home")}
            className={({ isActive }) =>
              cn(
                'grid h-10 w-10 place-items-center rounded-xl text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                isActive && 'bg-sidebar-accent text-primary',
              )
            }
          >
            <Home aria-hidden="true" className="h-[18px] w-[18px]" />
          </NavLink>
        </div>
      </div>

      <div
        aria-hidden={collapsed}
        className={cn(
          'sidebar-panel flex min-w-0 flex-1 flex-col overflow-hidden bg-card transition-[width,opacity] duration-200 ease-out motion-reduce:transition-none',
          collapsed && 'sidebar-panel--collapsed',
        )}
        style={{ width: collapsed ? 0 : 224, flexBasis: collapsed ? 0 : 224 }}
      >
        <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
          {!collapsed && <BrandLockup className="min-w-0" onClick={onNavigate} />}
        </div>

        <div className="px-3 pb-3 pt-4">
          <label className="relative block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={adminText("Search navigation")}
              aria-label={adminText("Search navigation")}
              className="h-9 w-full rounded-lg border border-input bg-background ps-9 pe-3 text-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
            />
          </label>
        </div>

        <nav
          aria-label={adminText("Console modules")}
          className="sidebar-panel__nav min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-4"
        >
          {filteredGroups.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">{adminText("No navigation items found.")}</p>
          ) : (
            filteredGroups.map((group) => {
              const isOpen = openGroups.includes(group.label)
              const isActive = isGroupActive(group, location.pathname)

              return (
                <section
                  key={group.label}
                  id={`sidebar-group-${group.label.toLowerCase()}`}
                  className="sidebar-group"
                >
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    aria-expanded={isOpen}
                    className={cn(
                      'flex min-h-9 w-full items-center gap-2 rounded-lg px-2 text-start text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isActive && 'bg-sidebar-accent/60 text-primary',
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{adminText(group.label)}</span>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 transition-transform duration-200',
                        isOpen && 'rotate-180',
                      )}
                    />
                  </button>

                  {isOpen && (
                    <ul className="sidebar-group__items ms-2 mt-1 space-y-1 border-s border-border ps-2">
                      {group.items.map((item) => {
                        const Icon = item.icon
                        const itemIsActive = activeItem?.href === item.href

                        return (
                          <li key={item.href}>
                            <Link
                              to={item.href}
                              onClick={onNavigate}
                              aria-current={itemIsActive ? 'page' : undefined}
                              className={cn(
                                'sidebar-panel__link group relative flex min-h-9 min-w-0 items-center gap-2.5 rounded-lg px-2 text-sm font-medium text-sidebar-foreground/75 transition-all duration-150 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                                itemIsActive &&
                                  'bg-secondary text-foreground ring-1 ring-inset ring-border',
                              )}
                            >
                              <span className="sidebar-panel__icon grid h-7 w-7 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors">
                                <Icon aria-hidden="true" className="h-4 w-4" />
                              </span>
                              <span className="min-w-0 flex-1 truncate">{adminText(item.label)}</span>
                              {counts?.[item.href] !== undefined && counts[item.href] > 0 && (
                                <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-primary">
                                  {counts[item.href]}
                                </span>
                              )}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </section>
              )
            })
          )}
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          {user && (
            <Link
              to={ROUTES.profile}
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-background p-2.5 transition-colors hover:border-primary/40 hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={adminText("Open profile for {p0}", {p0: String(user.name)})}
            >
              <span
                className={cn(
                  'grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xs font-semibold',
                  getRoleAvatarClasses(user.role),
                )}
                aria-hidden="true"
              >
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">
                  {user.name}
                </span>
                <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                  <RoleBadge role={user.role} className="px-1.5 py-0 text-[10px]" />
                  <span className="sr-only">{adminText(ROLE_LABELS[user.role])}</span>
                </span>
              </span>
            </Link>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled
              title={adminText("Account settings are not available yet")}
              className="min-w-0 justify-start px-2 text-xs text-muted-foreground"
            >
              <Settings aria-hidden="true" className="me-2 h-3.5 w-3.5" />{adminText("Settings")}</Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void logout()}
              className="shrink-0 px-2 text-xs text-muted-foreground hover:text-destructive"
            >
              <LogOut aria-hidden="true" className="me-2 h-3.5 w-3.5" />{adminText("Sign out")}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
