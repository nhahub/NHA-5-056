'use client';

import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

/** Sidebar row. Collapsed: icon only, the label stays for screen readers and shows as a tooltip. */
export function NavLink({ href, icon: Icon, label, active, collapsed, badge, badgeLabel, meta }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      data-tip={collapsed ? label : undefined}
      className={cn(
        'pv-nav-link relative flex h-10 items-center gap-3 rounded-lg text-sm leading-5 font-medium transition-colors',
        collapsed ? 'justify-center' : 'px-3',
        active ? tokens.navActive : tokens.navIdle,
        tokens.focusRing,
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={active ? 2 : 1.75} />
      <span className={cn('min-w-0 flex-1 truncate', collapsed && 'sr-only')}>{label}</span>
      {badge > 0 ? (
        collapsed ? (
          <>
            <span aria-hidden="true" className={cn('absolute end-2 top-2 size-2 rounded-full', tokens.dotBrand)} />
            <span className="sr-only">{badgeLabel}</span>
          </>
        ) : (
          <span className={cn('min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-semibold tabular-nums', tokens.countBadge)}>
            <span aria-hidden="true">{badge}</span>
            <span className="sr-only">{badgeLabel}</span>
          </span>
        )
      ) : null}
      {!collapsed && meta ? <span className={cn('text-xs tabular-nums', tokens.textMuted)}>{meta}</span> : null}
    </Link>
  );
}
