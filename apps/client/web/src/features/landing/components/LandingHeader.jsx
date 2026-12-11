'use client';

import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Suspense } from 'react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { AUTH_ROUTES, HOME_ROUTES, ROLES } from '@/features/auth/constants';
import { useLogout } from '@/features/auth/hooks/useAuthMutations';
import { useMe } from '@/features/auth/hooks/useMe';
import { PROVIDER_ROUTES } from '@/features/provider/constants/routes';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { Link, usePathname } from '@/i18n/navigation';
import { useLocale } from 'next-intl';
import { Brand } from '@/features/provider/components/shell/Brand';

const NAV_ITEMS = [
  ['home', '#top'],
  ['services', '#services'],
  ['howItWorks', '#how-it-works'],
  ['about', '/about'],
  ['contact', '/contact'],
  ['provider', '#become-provider'],
];

export function LandingHeader({ labels }) {
  const pathname = usePathname();
  const locale = useLocale();
  const navLabels = { ...labels, contact: labels.contact || (locale.startsWith('ar') ? 'تواصل معنا' : 'Contact') };
  const current = (href) => href.startsWith('#') ? pathname === '/' && activeAnchor === href : pathname === href;
  const destination = (href) => href.startsWith('#') ? `/${href}` : href;
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === pathname;
  const [activeAnchor, setActiveAnchor] = useState('#top');
  useEffect(() => {
    const sync = () => setActiveAnchor(window.location.hash || '#top');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event) => { if (event.key === 'Escape') { setMenuPath(null); document.querySelector('.tg-menu-button')?.focus(); } };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [menuOpen]);
  const session = useMe();
  const logout = useLogout();

  function closeMenu() {
    setMenuPath(null);
  }

  function renderSessionActions(isMobile = false) {
    const dashboardHref = session.data?.role === ROLES.PROVIDER
      ? HOME_ROUTES.providerDashboard
      : session.data?.role === ROLES.PATIENT
        ? HOME_ROUTES.patient
        : null;
    const profileHref = session.data?.role === ROLES.PROVIDER
      ? PROVIDER_ROUTES.profile
      : session.data?.role === ROLES.PATIENT
        ? PATIENT_ROUTES.profile
        : null;

    if (session.isError && !session.isFetching) {
      return (
        <button
          type="button"
          className="tg-start-button"
          aria-label={`${labels.sessionUnavailable} ${labels.retry}`}
          onClick={() => session.refetch()}
        >
          {labels.retry}
        </button>
      );
    }

    if (!session.data && (session.isPending || session.isFetching)) {
      return <span className="tg-auth-status max-md:hidden" role="status">{labels.checkingSession}</span>;
    }

    if (!session.data) {
      return (
        <>
          <Link className="tg-login-button" href={AUTH_ROUTES.login} onClick={isMobile ? closeMenu : undefined}>
            {labels.login}
          </Link>
          <Link className="tg-start-button" href={AUTH_ROUTES.register} onClick={isMobile ? closeMenu : undefined}>
            {labels.getStarted}
          </Link>
        </>
      );
    }

    return (
      <>
        {dashboardHref ? (
          <Link className="tg-login-button" href={dashboardHref} onClick={isMobile ? closeMenu : undefined}>
            {labels.dashboard}
          </Link>
        ) : null}
        {profileHref ? (
          <Link className="tg-login-button" href={profileHref} onClick={isMobile ? closeMenu : undefined}>
            {labels.profile}
          </Link>
        ) : null}
        <button
          type="button"
          className="tg-start-button rounded-lg"
          disabled={logout.isPending}
          onClick={() => {
            if (isMobile) closeMenu();
            logout.mutate();
          }}
        >
          {logout.isPending ? labels.loggingOut : labels.logout}
        </button>
      </>
    );
  }

  return (
    <header className="tg-header tg-reference-header">
      <div className="tg-header-inner tg-container flex h-full items-center justify-between gap-5 max-md:w-[calc(100%-32px)] max-md:gap-2">
        <Brand href="/" className="tg-brand" />

        <nav className="tg-desktop-nav tg-reference-nav hidden items-center xl:flex" aria-label={labels.mainNavigation}>
          {NAV_ITEMS.map(([key, href]) => (
            <Link
              key={key}
              href={destination(href)}
              aria-current={current(href) ? (href.startsWith('#') ? 'location' : 'page') : undefined}
              className={current(href) ? 'tg-nav-link is-current' : 'tg-nav-link'}
              onClick={() => { if (href.startsWith('#')) setActiveAnchor(href); }}
            >
              {navLabels[key]}
            </Link>
          ))}
        </nav>

        <div className="tg-header-actions flex h-full items-center gap-[10px] max-md:gap-1.5">
          <Suspense fallback={null}>
            <LanguageSwitcher />
          </Suspense>
          <span className="tg-theme-toggle">
            <ThemeToggle />
          </span>
          {renderSessionActions()}
          <button
            type="button"
            className="tg-menu-button"
            aria-label={menuOpen ? labels.closeMenu : labels.menu}
            aria-expanded={menuOpen}
            aria-controls="tg-mobile-navigation"
            onClick={() => setMenuPath((currentPath) => (currentPath === pathname ? null : pathname))}
          >
            {menuOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav id="tg-mobile-navigation" className="tg-mobile-nav absolute inset-x-0 top-full z-50 flex flex-col gap-1 border-b border-line bg-surface p-4 shadow-md md:px-6 xl:hidden" aria-label={labels.mainNavigation}>
          {NAV_ITEMS.map(([key, href]) => (
            <Link
              key={key}
              href={destination(href)}
              aria-current={current(href) ? (href.startsWith('#') ? 'location' : 'page') : undefined}
              className={[
                'tg-mobile-nav-link flex min-h-11 items-center rounded-lg px-3 text-content text-[15px] font-semibold md:text-base md:font-medium',
                current(href) ? 'is-current bg-primary-soft text-primary' : '',
              ].filter(Boolean).join(' ')}
              onClick={() => {
                if (href.startsWith('#')) setActiveAnchor(href);
                closeMenu();
              }}
            >
              {navLabels[key]}
            </Link>
          ))}
          <div className="tg-mobile-auth flex gap-2 pt-2">
            {renderSessionActions(true)}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
