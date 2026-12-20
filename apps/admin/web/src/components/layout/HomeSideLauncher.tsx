
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/HomeSideLauncher.tsx
 * ------------------------------------------------------------------
 * The third way into the dashboard from Home: a slim tab fixed to the
 * inline-end edge that only appears once the visitor has scrolled past the hero,
 * then expands on hover or keyboard focus into "Open Dashboard" plus deep links
 * to the top modules the signed-in role may open.
 *
 * Logical properties (`end-0`, `end-full`, `pe-2`, `ms-auto`, `rounded-s-2xl`)
 * keep it on the correct side in both LTR and RTL.
 */

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, LayoutDashboard } from 'lucide-react'
import { Link } from 'react-router'

import { type NavItem, navItemsForRole } from '@/components/layout/nav-config'
import { useAccess } from '@/hooks/useAccess'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'

/** Scroll offset (px) after which the launcher slides in — past the hero. */
const SHOW_AT = 480
/** How many modules the expanded panel deep-links to. */
const MAX_LINKS = 4

export function HomeSideLauncher() {
  const { text: adminText } = useAdminTextLocale()

  const { role, permissions } = useAccess()
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AT)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const links = useMemo<NavItem[]>(
    () => navItemsForRole(role, permissions).slice(0, MAX_LINKS),
    [role, permissions],
  )

  return (
    <div
      className={cn(
        'group fixed end-0 top-1/2 z-30 hidden -translate-y-1/2 transition-opacity duration-200 motion-reduce:transition-none lg:block',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0',
      )}
    >
      {/* Expanded panel — revealed on hover or keyboard focus. */}
      <div className="pointer-events-none absolute end-full top-1/2 -translate-y-1/2 pe-2 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 motion-reduce:transition-none">
        <div className="w-64 rounded-2xl border border-border bg-card p-2 shadow-lg">
          <Link
            to={ROUTES.dashboard}
            viewTransition
            className="flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LayoutDashboard aria-hidden="true" className="h-4 w-4 shrink-0" />{adminText("Open Dashboard")}<ArrowRight aria-hidden="true" className="ms-auto h-4 w-4 shrink-0 rtl:rotate-180" />
          </Link>

          <ul className="mt-1 space-y-0.5">
            {links.map((item) => (
              <li key={item.href}>
                <Link
                  to={item.href}
                  viewTransition
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <item.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                  {adminText(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* The slim tab itself. */}
      <Link
        to={ROUTES.dashboard}
        viewTransition
        aria-label={adminText("Open Dashboard")}
        className="flex h-36 w-9 flex-col items-center justify-center gap-2 rounded-s-2xl border border-e-0 border-border bg-card text-muted-foreground shadow-md transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
        <span
          aria-hidden="true"
          className="text-[11px] font-semibold uppercase tracking-[0.18em] [writing-mode:vertical-rl]"
        >{adminText("Dashboard")}</span>
      </Link>
    </div>
  )
}
