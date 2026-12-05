'use client';

import { Suspense, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { AUTH_ROUTES, INTENT_PROVIDER } from '@/features/auth/constants';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

const GUEST_LINKS = [
  { href: '/services', key: 'services', isPage: true },
  { href: '/#how', key: 'how' },
  { href: '/#faq', key: 'faq' },
  { href: '/#contact', key: 'contact' },
];

const PATIENT_LINKS = [
  { href: '/', key: 'home' },
  { href: '/services', key: 'book' },
  { href: '/patient/requests', key: 'requests' },
];

export function SiteHeader({ signedIn = false }) {
  const t = useTranslations('public.nav');
  const tp = useTranslations('patient.nav');
  const brand = useTranslations('common.app');
  const [open, setOpen] = useState(false);

  return (
    <header className={cn('sticky top-0 z-30 border-b', tokens.barSurface, tokens.border)}>
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label={brand('name')} className={cn('inline-flex shrink-0 items-center rounded-lg', tokens.focusRing)}>
          <BrandLogo decorative />
        </Link>

        {signedIn ? (
          <nav className="hidden items-center gap-1 lg:flex" aria-label={tp('home')}>
            {PATIENT_LINKS.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className={cn('rounded-lg px-3 py-2 text-sm font-medium', tokens.quietLink, tokens.focusRing)}
              >
                {tp(item.key)}
              </Link>
            ))}
          </nav>
        ) : (
          <nav className="hidden items-center gap-1 lg:flex" aria-label={t('home')}>
            {GUEST_LINKS.map((item) =>
              item.isPage ? (
                <Link
                  key={item.key}
                  href={item.href}
                  className={cn('rounded-lg px-3 py-2 text-sm font-medium', tokens.quietLink, tokens.focusRing)}
                >
                  {t(item.key)}
                </Link>
              ) : (
                <a
                  key={item.key}
                  href={item.href}
                  className={cn('rounded-lg px-3 py-2 text-sm font-medium', tokens.quietLink, tokens.focusRing)}
                >
                  {t(item.key)}
                </a>
              ),
            )}
          </nav>
        )}

        <div className="flex items-center gap-1">
          <Suspense fallback={null}>
            <LanguageSwitcher />
          </Suspense>
          <ThemeToggle />
          {signedIn ? (
            <button
              type="button"
              className={cn('inline-flex size-9 items-center justify-center rounded-lg lg:hidden', tokens.ghostButton, tokens.focusRing)}
              aria-expanded={open}
              aria-label={open ? t('closeMenu') : t('openMenu')}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-5" strokeWidth={1.75} /> : <Menu className="size-5" strokeWidth={1.75} />}
            </button>
          ) : (
            <>
              <Link href={AUTH_ROUTES.login} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'hidden sm:inline-flex')}>
                {t('signIn')}
              </Link>
              <Link href={AUTH_ROUTES.register} className={cn(buttonVariants({ variant: 'ink', size: 'sm' }), 'hidden sm:inline-flex')}>
                {t('join')}
              </Link>
              <button
                type="button"
                className={cn('inline-flex size-9 items-center justify-center rounded-lg lg:hidden', tokens.ghostButton, tokens.focusRing)}
                aria-expanded={open}
                aria-label={open ? t('closeMenu') : t('openMenu')}
                onClick={() => setOpen((value) => !value)}
              >
                {open ? <X className="size-5" strokeWidth={1.75} /> : <Menu className="size-5" strokeWidth={1.75} />}
              </button>
            </>
          )}
        </div>
      </div>

      {open ? (
        <div className={cn('border-t px-4 py-3 lg:hidden', tokens.border, tokens.surface)}>
          <nav className="flex flex-col gap-1">
            {signedIn
              ? PATIENT_LINKS.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    className={cn('rounded-lg px-3 py-2.5 text-sm font-medium', tokens.text, tokens.hoverFill)}
                    onClick={() => setOpen(false)}
                  >
                    {tp(item.key)}
                  </Link>
                ))
              : GUEST_LINKS.map((item) =>
                  item.isPage ? (
                    <Link
                      key={item.key}
                      href={item.href}
                      className={cn('rounded-lg px-3 py-2.5 text-sm font-medium', tokens.text, tokens.hoverFill)}
                      onClick={() => setOpen(false)}
                    >
                      {t(item.key)}
                    </Link>
                  ) : (
                    <a
                      key={item.key}
                      href={item.href}
                      className={cn('rounded-lg px-3 py-2.5 text-sm font-medium', tokens.text, tokens.hoverFill)}
                      onClick={() => setOpen(false)}
                    >
                      {t(item.key)}
                    </a>
                  ),
                )}
            {signedIn ? null : (
              <>
                <Link href={AUTH_ROUTES.login} className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'mt-2')}>
                  {t('signIn')}
                </Link>
                <Link href={AUTH_ROUTES.register} className={buttonVariants({ variant: 'ink', size: 'md' })}>
                  {t('join')}
                </Link>
                <Link
                  href={{ pathname: AUTH_ROUTES.register, query: { intent: INTENT_PROVIDER } }}
                  className={cn('px-1 pt-1 text-center text-sm', tokens.quietLink)}
                >
                  {t('joinProvider')}
                </Link>
              </>
            )}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
