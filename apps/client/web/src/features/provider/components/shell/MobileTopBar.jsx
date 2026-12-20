import { NotificationBell } from '@/features/notifications/components/NotificationInbox';
import { ChatNavButton } from '@/features/chat/components/ChatNavButton';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { AccountMenu } from './AccountMenu';
import { Brand } from './Brand';

/** Phones and tablets: brand and the account menu. Navigation is in the bottom bar. */
export function MobileTopBar() {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 lg:hidden',
        tokens.barSurface,
        tokens.border,
      )}
    >
      <Brand />
      <div className="flex items-center gap-2"><ChatNavButton role="provider"/><NotificationBell role="provider"/><AccountMenu variant="bar" /></div>
    </header>
  );
}
