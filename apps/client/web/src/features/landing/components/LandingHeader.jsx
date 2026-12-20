'use client';

import { useEffect, useRef, useState } from 'react';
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
import { Brand } from '@/features/provider/components/shell/Brand';

const NAV_ITEMS = [
  ['home', '#top'],
  ['services', '#services'],
  ['howItWorks', '#how-it-works'],
  ['about', '/about'],
  ...(process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true' ? [['community','/community']] : []),
  ['contact', '/contact'],
  ['provider', '#become-provider'],
];
const HOME_SCROLL_SECTION_IDS = ['top', 'services', 'community', 'how-it-works', 'become-provider'];

function isRouteOrNested(pathname, route) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export function LandingHeader({ labels }) {
  const pathname = usePathname();
  const isHeroPage = ['/', '/about', '/contact'].includes(pathname);
  const navLabels = labels;
  const current = (href) => {
    if (href === '/community') {
      return pathname === '/' ? activeAnchor === '#community' : isRouteOrNested(pathname, href);
    }
    if (href.startsWith('#')) {
      if (pathname === '/') return activeAnchor === href;
      if (href === '#services' && isRouteOrNested(pathname, '/services')) return true;
      if (href === '#become-provider' && isRouteOrNested(pathname, '/provider')) return true;
      return false;
    }
    return isRouteOrNested(pathname, href);
  };
  const currentType = (href) => pathname === '/' && (href.startsWith('#') || href === '/community') ? 'location' : 'page';
  const destination = (href) => href.startsWith('#') ? `/${href}` : href;
  const [menuPath, setMenuPath] = useState(null);
  const menuOpen = menuPath === pathname;
  const [activeAnchor, setActiveAnchor] = useState('#top');
  const navRef = useRef(null);
  const indicatorRef = useRef(null);
  useEffect(() => {
    if (pathname !== '/') return undefined;
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const sections = HOME_SCROLL_SECTION_IDS
      .map((id) => ({ href: `#${id}`, element: document.getElementById(id) }))
      .filter(({ element }) => element);
    if (!sections.length) return undefined;

    const header = document.querySelector('.tg-public-hero-header');
    let observer;
    let resizeObserver;
    let frame = 0;

    const update = () => {
      frame = 0;
      const activationLine = header?.getBoundingClientRect().bottom ?? 0;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const atPageEnd = maxScroll > 0 && window.scrollY >= maxScroll - 2;
      const activeSection = atPageEnd
        ? sections[sections.length - 1]
        : sections.find(({ element }) => {
          const rect = element.getBoundingClientRect();
          return rect.top <= activationLine && rect.bottom > activationLine;
        })
          ?? [...sections].reverse().find(({ element }) => element.getBoundingClientRect().top <= activationLine)
          ?? sections[0];

      setActiveAnchor((currentHref) => currentHref === activeSection.href ? currentHref : activeSection.href);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const rebuildObserver = () => {
      observer?.disconnect();
      const headerOffset = Math.ceil(header?.getBoundingClientRect().bottom ?? 0);
      const bottomOffset = Math.max(0, window.innerHeight - headerOffset - 1);
      observer = new IntersectionObserver(scheduleUpdate, {
        rootMargin: `-${headerOffset}px 0px -${bottomOffset}px 0px`,
        threshold: 0,
      });
      sections.forEach(({ element }) => observer.observe(element));
      scheduleUpdate();
    };

    rebuildObserver();
    if (header && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(rebuildObserver);
      resizeObserver.observe(header);
    }
    window.addEventListener('resize', rebuildObserver);
    window.addEventListener('hashchange', scheduleUpdate);
    window.addEventListener('popstate', scheduleUpdate);

    return () => {
      observer?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', rebuildObserver);
      window.removeEventListener('hashchange', scheduleUpdate);
      window.removeEventListener('popstate', scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);
  useEffect(() => {
    const nav = navRef.current;
    const indicator = indicatorRef.current;
    if (!nav || !indicator) return undefined;

    const updateIndicator = () => {
      const activeLink = nav.querySelector('.tg-nav-link.is-current');
      const navRect = nav.getBoundingClientRect();
      const activeRect = activeLink?.getBoundingClientRect();

      if (!activeRect?.width) {
        nav.classList.remove('has-active-indicator');
        indicator.style.opacity = '0';
        return;
      }

      const isRtl = getComputedStyle(nav).direction === 'rtl';
      const inlineStart = isRtl ? navRect.right - activeRect.right : activeRect.left - navRect.left;
      indicator.style.insetInlineStart = `${inlineStart}px`;
      indicator.style.width = `${activeRect.width}px`;
      indicator.style.opacity = '1';
      nav.classList.add('has-active-indicator');
    };

    updateIndicator();
    if (typeof ResizeObserver !== 'undefined') {
      const resizeObserver = new ResizeObserver(updateIndicator);
      resizeObserver.observe(nav);
      return () => resizeObserver.disconnect();
    }

    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [activeAnchor, pathname]);
  useEffect(() => {
    if (!isHeroPage) return undefined;
    const hero = document.querySelector('.tg-page .tgh');
    const header = document.querySelector('.tg-public-hero-header');
    const glass = header?.querySelector('.tg-header-inner');
    if (!hero || !header || !glass) return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      const next = hero.getBoundingClientRect().bottom <= glass.getBoundingClientRect().bottom;
      header.classList.toggle('is-past-hero', next);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (frame) window.cancelAnimationFrame(frame);
      header.classList.remove('is-past-hero');
    };
  }, [pathname, isHeroPage]);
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
    <header className={`tg-header tg-reference-header ${isHeroPage ? 'tg-public-hero-header' : ''}`}>
      <div className="tg-header-inner tg-container flex h-full items-center justify-between gap-5 max-md:w-[calc(100%-32px)] max-md:gap-2">
        <Brand href="/" className="tg-brand" />

        <nav ref={navRef} className="tg-desktop-nav tg-reference-nav relative hidden items-center xl:flex" aria-label={labels.mainNavigation}>
          <span ref={indicatorRef} className="tg-active-nav-indicator" aria-hidden="true" />
          {NAV_ITEMS.map(([key, href]) => (
            <Link
              key={key}
              href={destination(href)}
              aria-current={current(href) ? currentType(href) : undefined}
              className={current(href) ? 'tg-nav-link is-current' : 'tg-nav-link'}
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
              aria-current={current(href) ? currentType(href) : undefined}
              className={[
                'tg-mobile-nav-link flex min-h-11 items-center rounded-lg px-3 text-content text-[15px] font-semibold md:text-base md:font-medium',
                current(href) ? 'is-current bg-primary-soft text-primary' : '',
              ].filter(Boolean).join(' ')}
              onClick={closeMenu}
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
