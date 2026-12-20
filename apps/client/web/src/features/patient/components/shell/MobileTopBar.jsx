import { ChatNavButton } from '@/features/chat/components/ChatNavButton';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { NotificationBell } from './NotificationBell';
import { PatientAccountMenu } from './PatientAccountMenu';
import { MobileMenu } from './MobileMenu';
import { PatientBrand } from './PatientBrand';
import { PatientQuickToggles } from './PatientQuickToggles';

/** Phones and tablets: logo, theme and language buttons, notifications and the account menu. Navigation is in the menu drawer. */
export function MobileTopBar() {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-2 border-b px-4 sm:px-6 lg:hidden',
        tokens.surface,
        tokens.border,
      )}
    >
      <div className="flex items-center gap-2">
        <MobileMenu />
        <PatientBrand href={PATIENT_ROUTES.dashboard} />
      </div>
      <div className="flex items-center gap-2">
        <PatientQuickToggles className="hidden sm:flex" />
        <ChatNavButton role="patient"/>
        <NotificationBell />
        <PatientAccountMenu />
      </div>
    </header>
  );
}
