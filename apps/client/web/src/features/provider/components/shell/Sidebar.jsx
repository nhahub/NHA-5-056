'use client';

import { NotificationBell } from '@/features/notifications/components/NotificationInbox';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { AccountMenu } from './AccountMenu';
import { Brand } from './Brand';
import { SidebarNav } from './SidebarNav';

/**
 * Desktop sidebar (lg and up), on the reading-start side: right in Arabic, left in English.
 * Collapses to icons; the choice is kept in a cookie so the server renders the same width (no jump).
 */
export function Sidebar({ collapsed, onToggle }) {
  const t = useTranslations('provider.nav');
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      data-collapsed={collapsed || undefined}
      className={cn(
        'pv-sidebar sticky top-0 hidden h-dvh shrink-0 flex-col border-e lg:flex',
        tokens.surface,
        tokens.border,
      )}
    >
      <div className={cn('flex h-16 shrink-0 items-center', collapsed ? 'justify-center' : 'px-5')}>
        <Brand compact={collapsed} />
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className={cn('flex shrink-0 flex-col gap-1 border-t p-3', tokens.border)}>
        <div className={cn('flex',collapsed?'justify-center':'justify-end')}><NotificationBell role="provider"/></div>
        <AccountMenu collapsed={collapsed} />
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          data-tip={collapsed ? t('expand') : undefined}
          className={cn(
            'pv-nav-link flex h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors',
            collapsed ? 'justify-center' : 'px-3',
            tokens.navIdle,
            tokens.focusRing,
          )}
        >
          <ToggleIcon aria-hidden="true" className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} />
          <span className={cn(collapsed && 'sr-only')}>{collapsed ? t('expand') : t('collapse')}</span>
        </button>
      </div>
    </aside>
  );
}
