'use client';

import { ChevronDown, LogOut } from 'lucide-react';
import {useChatUnread} from '@/features/chat/hooks/useChat';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { tokens } from '@/components/ui/tokens';
import { useLogout } from '@/features/auth/hooks/useAuthMutations';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { useMyNotifications } from '../../hooks/usePatientData';
import { patientTokens } from '../../styles/patient-tokens';
import { LanguageSwitch } from './LanguageSwitch';
import { PATIENT_NAV, isActivePath } from './nav-items';
import { PatientAccountMenu } from './PatientAccountMenu';
import { PatientBrand } from './PatientBrand';
import { ThemeButton } from './PatientQuickToggles';
import { SUB_ITEMS, SubTree } from './PatientSidebar';

const ease = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

/** Three rounded bars that slide apart, shrink to dots, then turn into an X (and back). See .pt-burger in patient-glass.css. */
function Burger({ open }) {
  const [touched, setTouched] = useState(false);
  const [prev, setPrev] = useState(open);
  if (prev !== open) {
    setPrev(open);
    setTouched(true);
  }
  return (
    <span aria-hidden="true" className="pt-burger" data-open={open ? 'true' : 'false'} data-anim={touched ? 'true' : 'false'}>
      <i />
      <i />
      <i />
    </span>
  );
}

/**
 * Phones and tablets: a menu button (on the logo side of the top bar) that opens the same menu as the desktop
 * sidebar as a drawer from the start side (left in English, right in Arabic), with a backdrop.
 * Closes on a link tap, the backdrop, the close button and Escape.
 */
export function MobileMenu() {
  const t = useTranslations('patient.nav');
  const tc = useTranslations('common');
  const logout = useLogout();
  const pathname = usePathname();
  const { data } = useMyNotifications();
  const unread = data?.unreadCount ?? 0;
  const messages=useChatUnread('patient');
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  function onNavClick(event) {
    if (event.target.closest('a')) setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('menu')}
        aria-expanded={open}
        className={cn(
          'inline-flex size-10 shrink-0 items-center justify-center rounded-full',
          patientTokens.droplet,
          tokens.focusRing,
        )}
      >
        <Burger open={open} />
      </button>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={cn(
          'fixed inset-0 z-40 bg-black/45 transition-opacity duration-[600ms] ease-out lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        aria-label={t('label')}
        inert={!open}
        className={cn(
          'fixed start-2 top-2 bottom-2 z-50 flex w-[min(300px,calc(100vw-16px))] flex-col rounded-3xl px-[10px] py-4 lg:hidden',
          'transition-[translate,visibility] ease-[cubic-bezier(0.3,0.1,0.15,1)] motion-reduce:duration-0',
          open ? 'visible translate-x-0 duration-[750ms]' : 'duration-[650ms]',
          !open &&
            'invisible -translate-x-[calc(100%+16px)] rtl:translate-x-[calc(100%+16px)]',
          patientTokens.capsule,
          'pt-capsule-open pt-mobile-drawer',
        )}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center justify-between ps-1">
            <PatientBrand href={PATIENT_ROUTES.dashboard} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('close')}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-full text-content-secondary hover:bg-interactive-hover',
                tokens.focusRing,
              )}
            >
              <Burger open={open} />
            </button>
          </div>

          <div className={cn('mt-3 shrink-0 p-2')}>
            <PatientAccountMenu side="bottom" align="center" withLabel centered expanded={open} avatarSize={56} />
          </div>

          <div className="pt-side-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1" onClick={onNavClick}>
            <nav aria-label={t('label')} className="flex flex-col gap-2 pt-4 pb-2">
              <span className={cn('px-3 text-xs font-semibold tracking-wider uppercase', tokens.textMuted)}>{t('main')}</span>
              <ul className="flex flex-col gap-2">
                {PATIENT_NAV.map((item) => {
                  const active = isActivePath(pathname, item);
                  const Icon = item.icon;
                  const label = t(`items.${item.key}`);
                  const showDot = (item.badge === 'unread' && unread > 0) || (item.badge === 'messages' && messages.data > 0);
                  const subs = SUB_ITEMS[item.key];
                  const groupOpen = open && group === item.key;
                  return (
                    <li key={item.key} className="relative shrink-0">
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'relative flex h-10 w-full items-center gap-3 rounded-full text-sm font-medium',
                          active
                            ? 'border border-transparent bg-primary-soft text-primary'
                            : 'border border-transparent text-content-secondary transition-colors hover:bg-interactive-hover hover:text-content',
                          tokens.focusRing,
                        )}
                      >
                        <span className="flex size-9 shrink-0 items-center justify-center">
                          <Icon aria-hidden="true" className="size-[18px] opacity-80" strokeWidth={active ? 1.75 : 1.5} />
                        </span>
                        <span>{label}</span>
                        {showDot ? (
                          <span aria-hidden="true" className={cn('absolute end-2.5 top-2.5 size-2 rounded-full', tokens.dotBrand)} />
                        ) : null}
                      </Link>
                      {subs ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setGroup(groupOpen ? null : item.key)}
                            aria-expanded={groupOpen}
                            aria-label={label}
                            className={cn(
                              'absolute end-2 top-1.5 flex size-7 items-center justify-center rounded-full text-content-secondary hover:text-primary',
                              tokens.focusRing,
                            )}
                          >
                            <ChevronDown
                              aria-hidden="true"
                              className={cn('size-4 transition-transform duration-300', groupOpen ? 'rotate-180' : null)}
                            />
                          </button>
                          <div
                            className={cn(
                              'grid transition-[grid-template-rows,opacity] duration-300',
                              ease,
                              groupOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                            )}
                          >
                            <SubTree
                              item={item}
                              subs={subs}
                              t={t}
                              pathname={pathname}
                              tabIndex={groupOpen ? 0 : -1}
                              className="mt-1 ms-[17px] flex min-h-0 flex-col overflow-hidden pe-2"
                            />
                          </div>
                        </>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
          <div className={cn('mt-2 flex shrink-0 flex-col gap-1 px-4 py-3')}>
            <div className="flex items-center justify-between gap-2">
              <span className={cn('text-xs font-medium', tokens.textMuted)}>{t('theme')}</span>
              <ThemeButton />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className={cn('text-xs font-medium', tokens.textMuted)}>{t('language')}</span>
              <LanguageSwitch />
            </div>
            <button
              type="button"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
              className={cn(
                'mt-1 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-medium text-content-secondary transition-colors hover:bg-red-500/10 hover:text-red-600 disabled:opacity-60 dark:hover:bg-red-500/20 dark:hover:text-red-300',
                tokens.focusRing,
              )}
            >
              <LogOut aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={1.75} />
              {tc('session.logout')}
            </button>
          </div>
        </div>

      </aside>
    </>
  );
}
