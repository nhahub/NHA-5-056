'use client';

import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useNavState } from '../../hooks/useNavState';
import { BOTTOM_NAV, isActivePath } from './nav-items';

/**
 * Phones: a floating dock above the home indicator. One color: the current tab is an ink pill with its
 * label, the others are icons (their labels stay for screen readers). Teal is kept for the new-requests count.
 */
export function BottomNav() {
  const t = useTranslations('provider.nav');
  const pathname = usePathname();
  const { pending } = useNavState();

  return (
    <nav
      aria-label={t('label')}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] lg:hidden"
    >
      <ul
        className={cn(
          'pointer-events-auto mx-auto flex h-16 max-w-md items-center justify-between gap-1 rounded-[22px] border px-2 shadow-lg',
          tokens.dockSurface,
          tokens.border,
        )}
      >
        {BOTTOM_NAV.map((item) => {
          const active = isActivePath(pathname, item);
          const badge = item.badge === 'pending' ? pending : 0;
          const Icon = item.icon;
          const label = t(`items.${item.key}`);
          return (
            <li key={item.key} className={cn('flex', active ? 'shrink-0' : 'flex-1 justify-center')}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-12 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition-[background-color,color,padding] duration-200',
                  active ? cn('px-4', tokens.dockActive) : cn('w-12', tokens.dockIdle),
                  tokens.focusRing,
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={active ? 2 : 1.75} />
                <span className={cn('whitespace-nowrap', !active && 'sr-only')}>{label}</span>
                {badge > 0 ? (
                  <span
                    className={cn(
                      'absolute -top-0.5 end-0.5 min-w-[18px] rounded-full px-1 text-center text-[10px] leading-[18px] font-semibold tabular-nums',
                      tokens.countBadge,
                    )}
                  >
                    <span aria-hidden="true">{badge}</span>
                    <span className="sr-only">{t('newCount', { count: badge })}</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
