/**
 * src/components/layout/HomeLayout.tsx
 * ------------------------------------------------------------------
 * The public shell around `/`: skip link, the sticky navbar that floats over the
 * dark hero and turns to glass on scroll, the main landmark and the side
 * launcher that only appears once the hero has scrolled past.
 *
 * The dashboard lives in its own shell (DashboardLayout) so each can keep its
 * own chrome without a shared conditional.
 */

import { Outlet } from 'react-router'

import { AppNavbar } from './AppNavbar'
import { HomeSideLauncher } from './HomeSideLauncher'
import { SkipToContent } from './SkipToContent'

export function HomeLayout() {
  return (
    <div className="min-h-screen bg-background">
      <SkipToContent />
      <AppNavbar />

      <main id="main-content" tabIndex={-1} className="min-h-screen focus:outline-none">
        <Outlet />
      </main>

      <HomeSideLauncher />
    </div>
  )
}
