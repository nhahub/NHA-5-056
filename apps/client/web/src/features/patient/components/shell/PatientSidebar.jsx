'use client';

import { ChevronDown, ChevronRight } from 'lucide-react';
import {useChatUnread} from '@/features/chat/hooks/useChat';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { tokens } from '@/components/ui/tokens';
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

const STORAGE_KEY = 'patient-sidebar-open';

// Items that have a small menu. The "tab" in the address says which list the page should show.
export const SUB_ITEMS = {
  requests: ['open', 'offers', 'past'],
  bookings: ['upcoming', 'completed'],
};

// One row of a small menu, drawn on a thin tree line with a rounded elbow (the line and elbow flip in Arabic).
function SubRow({ item, sub, label, active, tabIndex }) {
  return (
    <li
      className={cn(
        'relative py-0.5 ps-5',
        'before:absolute before:start-0 before:top-0 before:h-full before:w-px before:bg-line-strong',
        'after:absolute after:start-0 after:top-0 after:h-1/2 after:w-3.5 after:rounded-es-xl after:border-s after:border-b after:border-line-strong',
        'last:before:h-1/2 last:before:hidden',
      )}
    >
      <Link
        href={{ pathname: item.href, query: { tab: sub } }}
        tabIndex={tabIndex}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-8 items-center rounded-full px-3 text-[13px]',
          active
            ? 'bg-primary-soft font-medium text-primary'
            : cn(
                tokens.textMuted,
                'hover:bg-interactive-hover hover:text-content',
              ),
          tokens.focusRing,
        )}
      >
        {label}
      </Link>
    </li>
  );
}

function SubRows({ item, subs, t, pathname, tabIndex }) {
  const params = useSearchParams();
  const tab = params.get('tab') ?? subs[0];
  const here = isActivePath(pathname, item);
  return subs.map((sub) => (
    <SubRow
      key={sub}
      item={item}
      sub={sub}
      label={t(`sub.${sub}`)}
      active={here && tab === sub}
      tabIndex={tabIndex}
    />
  ));
}

export function SubTree({ item, subs, t, pathname, tabIndex, className }) {
  return (
    <ul className={className}>
      <Suspense fallback={null}>
        <SubRows
          item={item}
          subs={subs}
          t={t}
          pathname={pathname}
          tabIndex={tabIndex}
        />
      </Suspense>
    </ul>
  );
}

const ease = 'ease-[cubic-bezier(0.22,1,0.36,1)]';

/**
 * Desktop (lg and up): a floating glass capsule on the reading-start side (left in English, right in Arabic).
 * Narrow (72px, icons): hovering an icon opens a small popover (a tooltip, or the item's menu).
 * Open (260px): the round arrow on its edge opens it and pushes the page and shows labels,
 * the full logo, the small menus, theme, language and the account name. Its state is remembered.
 */
export function PatientSidebar() {
  const t = useTranslations('patient.nav');
  const pathname = usePathname();
  const { data } = useMyNotifications();
  const unread = data?.unreadCount ?? 0;
  const messages=useChatUnread('patient');
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (window.localStorage.getItem(STORAGE_KEY) === '1') setOpen(true);
    } catch {
      /* storage blocked: stay narrow */
    }
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    setGroup(null);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  // Text that fades in after the capsule has grown and fades out at once when it shrinks.
  const reveal = cn(
    'overflow-hidden whitespace-nowrap transition-[opacity,max-width]',
    open
      ? 'max-w-[180px] opacity-100 delay-[220ms] duration-500'
      : 'max-w-0 opacity-0 duration-200',
  );

  const slide = cn(
    'transition-[width]',
    open
      ? 'duration-[900ms] ease-[cubic-bezier(0.2,1.7,0.35,1)]'
      : 'duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)]',
  );

  return (
    <>
      {/* Takes the sidebar's place in the page row and grows with it, so the content is pushed and narrows (never covered). */}
      <div
        aria-hidden="true"
        className={cn(
          'hidden shrink-0 lg:block',
          slide,
          open ? 'w-[248px]' : 'w-[72px]',
        )}
      />
      <aside
        aria-label={t('label')}
        className={cn(
          'fixed start-4 top-4 bottom-4 z-40 hidden flex-col justify-between rounded-3xl px-[10px] py-4 lg:flex',
          slide,
          open ? 'w-[232px]' : 'w-[56px]',
          patientTokens.capsule,
          open ? 'pt-capsule-open' : null,
        )}
      >
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-label={open ? t('collapse') : t('expand')}
          className={cn(
            'absolute -end-3 top-6 z-10 flex size-6 items-center justify-center rounded-full text-content-secondary hover:text-primary',
            patientTokens.droplet,
            tokens.focusRing,
          )}
        >
          <ChevronRight
            aria-hidden="true"
            className={cn(
              'size-3.5 transition-transform duration-300',
              open ? 'rotate-180 rtl:rotate-0' : 'rtl:rotate-180',
            )}
            strokeWidth={1.75}
          />
        </button>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-11 shrink-0 items-center">
            <PatientBrand
              key={open ? 'full' : 'short'}
              compact={!open}
              href={PATIENT_ROUTES.dashboard}
              className={open ? 'ps-1' : undefined}
            />
          </div>

          {/* In the design the icons sit in the middle of the capsule, well below the logo. */}
          <div
            className={cn(
              'flex min-h-0 flex-1 flex-col',
              open
                ? 'pt-side-scroll overflow-y-auto overscroll-contain pe-1'
                : null,
            )}
          >
            <nav
              aria-label={t('label')}
              className={cn(
                'flex shrink-0 flex-col gap-2 pb-2 transition-[padding-top] duration-500 ease-out',
                open ? 'pt-5' : 'pt-[min(24vh,200px)]',
              )}
            >
              <span
                className={cn(
                  'px-3 text-xs font-semibold tracking-wider uppercase',
                  tokens.textMuted,
                  reveal,
                )}
              >
                {t('main')}
              </span>
              <ul className="flex shrink-0 flex-col gap-2">
                {PATIENT_NAV.map((item) => {
                  const active = isActivePath(pathname, item);
                  const Icon = item.icon;
                  const label = t(`items.${item.key}`);
                  const showDot = (item.badge === 'unread' && unread > 0) || (item.badge === 'messages' && messages.data > 0);
                  const subs = SUB_ITEMS[item.key];
                  const groupOpen = open && group === item.key;
                  return (
                    <li key={item.key} className="pt-item relative shrink-0">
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
                          <Icon
                            aria-hidden="true"
                            className="size-[18px] opacity-80"
                            strokeWidth={active ? 1.75 : 1.5}
                          />
                        </span>
                        <span className={reveal}>{label}</span>
                        {showDot ? (
                          <span
                            aria-hidden="true"
                            className={cn(
                              'absolute end-2.5 top-2.5 size-2 rounded-full',
                              tokens.dotBrand,
                            )}
                          />
                        ) : null}
                      </Link>

                      {open && subs ? (
                        <button
                          type="button"
                          onClick={() => setGroup(groupOpen ? null : item.key)}
                          aria-expanded={groupOpen}
                          aria-label={label}
                          className={cn(
                            'absolute end-2 top-2 flex size-7 items-center justify-center rounded-full text-content-secondary hover:text-primary',
                            tokens.focusRing,
                          )}
                        >
                          <ChevronDown
                            aria-hidden="true"
                            className={cn(
                              'size-4 transition-transform duration-300',
                              groupOpen ? 'rotate-180' : null,
                            )}
                          />
                        </button>
                      ) : null}

                      {/* Open sidebar: the small menu slides open under the item. */}
                      {open && subs ? (
                        <div
                          className={cn(
                            'grid transition-[grid-template-rows,opacity] duration-300',
                            ease,
                            groupOpen
                              ? 'grid-rows-[1fr] opacity-100'
                              : 'grid-rows-[0fr] opacity-0',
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
                      ) : null}

                      {/* Narrow sidebar: a white popover slides out on hover and keyboard focus (the item's menu, or just its name). */}
                      {!open ? (
                        <div className="pt-pop absolute start-full top-0 z-50 ps-3">
                          {subs ? (
                            <div
                              className={cn(
                                'w-48 rounded-2xl p-3',
                                patientTokens.popover,
                              )}
                            >
                              <SubTree
                                item={item}
                                subs={subs}
                                t={t}
                                pathname={pathname}
                                className="ms-3 flex flex-col pe-1"
                              />
                            </div>
                          ) : (
                            <span
                              className={cn(
                                'flex h-11 items-center rounded-2xl px-4 text-sm font-semibold whitespace-nowrap',
                                tokens.text,
                                patientTokens.popover,
                              )}
                            >
                              {label}
                            </span>
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        </div>

        <div
          className={cn(
            'flex shrink-0 flex-col gap-1.5 pt-1.5',
            open ? cn('border-t', tokens.border) : null,
          )}
        >
          {open ? (
            <div className="pt-fade flex flex-col gap-1 px-1">
              <div className="flex items-center justify-between gap-2">
                <span className={cn('text-xs font-medium', tokens.textMuted)}>
                  {t('theme')}
                </span>
                <ThemeButton />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={cn('text-xs font-medium', tokens.textMuted)}>
                  {t('language')}
                </span>
                <LanguageSwitch />
              </div>
            </div>
          ) : null}
          <PatientAccountMenu
            side="top"
            align="start"
            withLabel
            expanded={open}
          />
        </div>
      </aside>
    </>
  );
}
