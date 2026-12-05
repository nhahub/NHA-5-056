
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/DashboardLayout.tsx
 * ------------------------------------------------------------------
 * The dashboard shell: an animated sidebar panel (288px ⇄ 64px icon rail) beside a sticky
 * glass top bar and a scrollable content area.
 *
 *  · One animated box owns the width, so nothing jumps while it transitions.
 *  · Below 1024px the rail becomes an off-canvas drawer opened from the top bar.
 *  · Breadcrumbs, the sidebar, the mobile drawer and the command palette all
 *    read from the single `nav-config`.
 *  · The skip link stays the first focusable element and targets the
 *    `#main-content` landmark.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ChevronRight, Menu, PanelLeft } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
import { useAuth } from '@/hooks/useAuth'
import { useCommandPalette } from '@/hooks/useCommandPalette'
import { useDocumentRole } from '@/hooks/useDocumentRole'
import { api } from '@/lib/api'
import type { DashboardResponse } from '@/features/dashboard/types'
import {
  SIDEBAR_WIDTH_COLLAPSED,
  SIDEBAR_WIDTH_EXPANDED,
  useSidebarCollapsed,
} from '@/hooks/useSidebarCollapsed'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'

import { AppSidebar } from './AppSidebar'
import { CommandPalette } from './CommandPalette'
import { ConsoleActions } from './ConsoleActions'
import { findNavItem } from './nav-config'
import { SkipToContent } from './SkipToContent'

export function DashboardLayout() {
  const { text: adminText, isRtl } = useAdminTextLocale()

  const { user, token } = useAuth()
  const location = useLocation()
  const [sidebarCounts, setSidebarCounts] = useState<Record<string, number>>({})

  const loadSidebarCounts = useCallback(async () => {
    if (!token) return
    try {
      const response = await api.get<DashboardResponse>('/dashboard')
      const services = response?.data?.sections?.services
      if (services && !('unavailable' in services)) {
        const next: Record<string, number> = {}
        if (typeof services.applicationsPendingReview === 'number') {
          next[ROUTES.serviceApplications] = services.applicationsPendingReview
        }
        if (typeof services.assessmentsNeedsScheduling === 'number') {
          next[ROUTES.practicalAssessments] = services.assessmentsNeedsScheduling
        }
        setSidebarCounts(next)
      }
    } catch {
      /* Ignore badge fetch failures outside active authenticated runtime */
    }
  }, [token])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSidebarCounts()
    }, 0)
    const onRefresh = () => void loadSidebarCounts()
    window.addEventListener('tabibi:services-updated', onRefresh)
    window.addEventListener('focus', onRefresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('tabibi:services-updated', onRefresh)
      window.removeEventListener('focus', onRefresh)
    }
  }, [loadSidebarCounts])
  const { collapsed, toggle } = useSidebarCollapsed()
  const { open: paletteOpen, setOpen: setPaletteOpen } = useCommandPalette()
  const [drawerOpen, setDrawerOpen] = useState(false)
  /**
   * Hover/focus "peek": while the rail is pinned collapsed, hovering it (or
   * focusing it with the keyboard) temporarily expands it to reveal the labels.
   * The peek never changes the persisted state and never reflows the page —
   * the expanded rail overlays the content instead of pushing it.
   */
  const [peek, setPeek] = useState(false)
  const peekTimeout = useRef<number | null>(null)

  useDocumentRole(user?.role)

  /** True while the rail should be drawn wide (pinned open, or a peek is active). */
  const railExpanded = !collapsed || peek
  /** Width the page content reserves — the persisted state, never the peek. */
  const layoutWidth = collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH_EXPANDED
  const railWidth = railExpanded ? SIDEBAR_WIDTH_EXPANDED : SIDEBAR_WIDTH_COLLAPSED
  const current = findNavItem(location.pathname)

  const cancelPeek = useCallback(() => {
    if (peekTimeout.current !== null) {
      window.clearTimeout(peekTimeout.current)
      peekTimeout.current = null
    }
  }, [])

  const openPeek = useCallback(() => {
    cancelPeek()
    setPeek(true)
  }, [cancelPeek])

  /** Close the peek after a short grace period so transit between rows never flickers. */
  const scheduleClosePeek = useCallback(() => {
    cancelPeek()
    peekTimeout.current = window.setTimeout(() => setPeek(false), 90)
  }, [cancelPeek])

  useEffect(() => cancelPeek, [cancelPeek])

  /**
   * Pin/unpin the rail. Clearing the peek here (an event handler, not an effect)
   * guarantees a pinned-open rail never inherits a stale hover-expand, so the
   * first un-hover after pinning behaves exactly as expected.
   */
  const handleToggleCollapsed = useCallback(() => {
    cancelPeek()
    setPeek(false)
    toggle()
  }, [cancelPeek, toggle])

  return (
    <div className="min-h-screen bg-background">
      <SkipToContent />

      {/* ── Desktop rail ──────────────────────────────────────────────── */}
      <aside
        id="console-sidebar"
        style={{ width: railWidth }}
        aria-label={adminText("Console navigation")}
        onMouseEnter={collapsed ? openPeek : undefined}
        onMouseLeave={collapsed ? scheduleClosePeek : undefined}
        onFocus={collapsed ? openPeek : undefined}
        onBlur={(event) => {
          if (!collapsed) return
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) scheduleClosePeek()
        }}
        className={cn(
          'animate-slide-in-shell rtl:[--slide-from:24px] fixed inset-y-0 start-0 z-40 hidden overflow-hidden border-e border-sidebar-border bg-sidebar transition-[width,box-shadow] duration-200 ease-out motion-reduce:transition-none lg:block',
          peek && 'shadow-2xl',
        )}
      >
        <AppSidebar collapsed={!railExpanded} counts={sidebarCounts} onToggleCollapsed={handleToggleCollapsed} />
      </aside>

      {/* ── Mobile drawer ─────────────────────────────────────────────── */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side={isRtl ? "right" : "left"}
          className="w-[min(20rem,calc(100vw-2.5rem))] max-w-[calc(100vw-2.5rem)] p-0 [&>button]:hidden"
        >
          <SheetTitle className="sr-only">{adminText("Console navigation")}</SheetTitle>
          <SheetDescription className="sr-only">{adminText("Jump to a module of the Tabibi Go console.")}</SheetDescription>
          {/* Cancels the sheet's own padding so the rail stays full-bleed. */}
          <div className="flex min-h-0 flex-1 flex-col">
            <AppSidebar
              collapsed={false}
              counts={sidebarCounts}
              onToggleCollapsed={() => setDrawerOpen(false)}
              onNavigate={() => setDrawerOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Content column ────────────────────────────────────────────── */}
      <div
        style={{ '--sidebar-width': `${layoutWidth}px` } as CSSProperties}
        className="lg:ps-[var(--sidebar-width)] transition-[padding] duration-200 ease-out motion-reduce:transition-none"
      >
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-full lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label={adminText("Open navigation")}
              aria-expanded={drawerOpen}
              aria-controls="console-sidebar"
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden rounded-full lg:inline-flex"
              onClick={toggle}
              aria-label={collapsed ? adminText("Expand navigation panel") : adminText("Collapse navigation panel")}
              aria-expanded={!collapsed}
              aria-keyshortcuts="Control+B Meta+B"
            >
              <PanelLeft aria-hidden="true" className="h-4 w-4" />
            </Button>

            <nav aria-label={adminText("Breadcrumb")} className="min-w-0 flex-1">
              <ol className="flex items-center gap-1.5 text-sm">
                <li className="hidden shrink-0 sm:block">
                  <Link
                    to={ROUTES.root}
                    viewTransition
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >{adminText("Home")}</Link>
                </li>
                {current && (
                  <>
                    <li aria-hidden="true" className="hidden text-muted-foreground sm:block">
                      <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </li>
                    <li className="hidden shrink-0 text-muted-foreground sm:block">
                      {adminText(current.group)}
                    </li>
                  </>
                )}
                <li aria-hidden="true" className="hidden text-muted-foreground sm:block">
                  <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </li>
                <li aria-current="page" className="truncate font-medium text-foreground">
                  {current ? adminText(current.item.label) : adminText("Home")}
                </li>
              </ol>
            </nav>

            <ConsoleActions
              showPrimaryAction={false}
              onOpenPalette={() => setPaletteOpen(true)}
              className={cn('shrink-0')}
            />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          <div className="animate-rise-in mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <Outlet />
          </div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}

export default DashboardLayout
