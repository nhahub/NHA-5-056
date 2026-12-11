
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/AppNavbar.tsx
 * ------------------------------------------------------------------
 * The console's public-facing top bar (used on Home).
 *
 *  · 64px, fixed to the top of the page grid.
 *  · Transparent over Home's teal sky (light text) and switching to a frosted
 *    bar (hairline border + blur over the page colour) once the page scrolls
 *    ~16px, so it is always legible — and theme-correct — in both themes.
 *  · Home's hero carries the page actions, so the bar shows no create button.
 *  · Links come from the single nav config; the active one gets a translucent
 *    pill and `aria-current="page"` (set by NavLink).
 *  · Below 1024px the links collapse into a sheet opened from the hamburger.
 *  · Search / notifications / theme / account come from the shared action
 *    cluster so Home and the dashboard stay in sync.
 */

import { useEffect, useState } from 'react'
import { Menu, Search } from 'lucide-react'
import { NavLink } from 'react-router'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { useAccess } from '@/hooks/useAccess'
import { useAuth } from '@/hooks/useAuth'
import { useCommandPalette } from '@/hooks/useCommandPalette'
import { cn } from '@/lib/utils'

import { BrandLockup } from './BrandMark'
import { CommandPalette } from './CommandPalette'
import { ConsoleActions } from './ConsoleActions'
import { navbarLinks } from './nav-config'

/** Scroll offset (px) after which the bar turns to glass. */
const GLASS_AT = 16

export function AppNavbar() {
  const { text: adminText, isRtl } = useAdminTextLocale()

  const { logout } = useAuth()
  const { role, permissions } = useAccess()
  const links = navbarLinks(role, permissions)

  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { open: paletteOpen, setOpen: setPaletteOpen } = useCommandPalette()

  // Light-on-teal while the bar floats over the sky at the top of Home.
  const onHero = !scrolled

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > GLASS_AT)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const linkClass = (isActive: boolean) =>
    cn(
      'inline-block shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 xl:px-3.5',
      onHero
        ? 'focus-visible:ring-[var(--hero-fg)] focus-visible:ring-offset-transparent'
        : 'focus-visible:ring-ring focus-visible:ring-offset-background',
      isActive
        ? onHero
          ? 'bg-[var(--glass-strong)] text-[var(--hero-fg)]'
          : 'bg-accent text-accent-foreground'
        : onHero
          ? 'text-[var(--hero-muted)] hover:text-[var(--hero-fg)]'
          : 'text-muted-foreground hover:text-foreground',
    )

  const iconButtonClass = cn(
    'rounded-full',
    onHero && 'text-[var(--hero-fg)] hover:bg-[var(--glass)] hover:text-[var(--hero-fg)]',
  )

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 h-16 transition-colors duration-200 motion-reduce:transition-none',
          scrolled
            ? 'border-b border-border/70 bg-background/85 backdrop-blur-md supports-[backdrop-filter]:bg-background/70'
            : 'border-b border-transparent bg-transparent',
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
          {/* The full wordmark needs ~115px; phones get the mark so the actions still fit.
              (Wrapped: `cn` does not merge classes, so `hidden` cannot override the
              lockup's own `inline-flex`.) */}
          <div className="shrink-0 sm:hidden">
            <BrandLockup compact onHero={onHero} />
          </div>
          <div className="hidden shrink-0 sm:block">
            <BrandLockup onHero={onHero} />
          </div>

          {/* Centered links — can scroll (never overflow) if the role exposes many. */}
          <nav aria-label={adminText("Primary")} className="hidden min-w-0 flex-1 justify-center lg:flex">
            <ul className="flex min-w-0 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] xl:gap-1 [&::-webkit-scrollbar]:hidden">
              {links.map((link) => (
                <li key={link.href} className="shrink-0">
                  <NavLink to={link.href} end className={({ isActive }) => linkClass(isActive)}>
                    {adminText(link.label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ms-auto flex shrink-0 items-center gap-1.5 lg:ms-0">
            <ConsoleActions onHero={onHero} showPrimaryAction={false} onOpenPalette={() => setPaletteOpen(true)} />

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(iconButtonClass, 'lg:hidden')}
              onClick={() => setMobileOpen(true)}
              aria-label={adminText("Open menu")}
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile navigation sheet */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side={isRtl ? "left" : "right"}
          className="w-[min(20rem,calc(100vw-2.5rem))] gap-0 overflow-y-auto"
        >
          <SheetTitle className="sr-only">{adminText("Navigation")}</SheetTitle>
          <SheetDescription className="sr-only">{adminText("Jump to a module of the Tabibi Go console.")}</SheetDescription>

          <div className="mb-6 mt-2">
            <BrandLockup onClick={() => setMobileOpen(false)} />
          </div>

          <nav aria-label={adminText("Mobile")} className="flex-1">
            <ul className="space-y-1">
              {links.map((link) => (
                <li key={link.href}>
                  <NavLink
                    to={link.href}
                    end
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <link.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    {adminText(link.label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-6 space-y-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start gap-2"
              onClick={() => {
                setMobileOpen(false)
                setPaletteOpen(true)
              }}
            >
              <Search aria-hidden="true" className="h-4 w-4" />{adminText("Search modules")}</Button>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start gap-2"
              onClick={() => void logout()}
            >{adminText("Sign out")}</Button>
          </div>
        </SheetContent>
      </Sheet>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  )
}
