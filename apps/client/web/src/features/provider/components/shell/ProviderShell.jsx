'use client';

import { NotificationLive } from '@/features/notifications/components/NotificationLive';
import { ChatLive } from '@/features/chat/components/ChatLive';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useSidebarState } from '../../hooks/useSidebarState';
import { BottomNav } from './BottomNav';
import { MobileTopBar } from './MobileTopBar';
import { ProviderSessionProvider } from './session-context';
import { Sidebar } from './Sidebar';

/** App frame for /provider/*: sidebar (desktop), top bar + bottom tabs (phones), one <main>. */
export function ProviderShell({ user, initialCollapsed = false, children }) {
  const t = useTranslations('provider.nav');
  const { collapsed, toggle } = useSidebarState(initialCollapsed);

  return (
    <ProviderSessionProvider user={user}>
      <ChatLive>
      <NotificationLive/>
      <a
        href="#main"
        className={cn(
          'sr-only z-50 rounded-lg px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:start-4 focus:top-4',
          tokens.inkButton,
        )}
      >
        {t('skip')}
      </a>
      <div className="flex min-h-dvh">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar />
          <main
            id="main"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-14"
          >
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </ChatLive>
    </ProviderSessionProvider>
  );
}
