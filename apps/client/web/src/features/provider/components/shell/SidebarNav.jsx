'use client';

import {useChatUnread} from '@/features/chat/hooks/useChat';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useNavState } from '../../hooks/useNavState';
import { useProviderStatus } from '../../hooks/useProviderStatus';
import { NavLink } from './NavLink';
import { ACCOUNT_NAV, MAIN_NAV, isActivePath } from './nav-items';

export function SidebarNav({ collapsed }) {
  const t = useTranslations('provider.nav');
  const pathname = usePathname();
  const { approved, pending } = useNavState();
  const { progress } = useProviderStatus();
  const showSetup = !approved;
  const messages=useChatUnread('provider');

  const renderItem = (item) => {
    if (item.when === 'setup' && !showSetup) return null;
    const badge = item.badge === 'pending' ? pending : item.badge === 'messages' ? messages.data ?? 0 : 0;
    return (
      <li key={item.key}>
        <NavLink
          href={item.href}
          icon={item.icon}
          label={t(`items.${item.key}`)}
          active={isActivePath(pathname, item)}
          collapsed={collapsed}
          badge={badge}
          badgeLabel={t('newCount', { count: badge })}
          meta={item.key === 'setup' ? `${progress.percent}%` : null}
        />
      </li>
    );
  };

  return (
    <nav
      aria-label={t('label')}
      className={cn('flex min-h-0 flex-1 flex-col gap-6 px-3 py-2', 'overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-width:thin]')}
    >
      <ul className="flex flex-col gap-1">{MAIN_NAV.map(renderItem)}</ul>
      <div>
        <p
          className={cn(
            'mb-1.5 px-3 text-xs leading-[18px] font-medium',
            tokens.textMuted,
            collapsed && 'sr-only',
          )}
        >
          {t('accountGroup')}
        </p>
        <ul className="flex flex-col gap-1">{ACCOUNT_NAV.map(renderItem)}</ul>
      </div>
    </nav>
  );
}
