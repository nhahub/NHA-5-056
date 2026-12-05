'use client';

import {useChatUnread} from '@/features/chat/hooks/useChat';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useMyNotifications } from '../../hooks/usePatientData';
import { PATIENT_NAV, isActivePath } from './nav-items';
import { patientTokens } from '../../styles/patient-tokens';

/** Phones: a glass bar at the bottom. The current tab is a pill with its label, the others are round icons. */
export function PatientBottomNav() {
  const t = useTranslations('patient.nav');
  const pathname = usePathname();
  const { data } = useMyNotifications();
  const unread = data?.unreadCount ?? 0;
  const messages=useChatUnread('patient');

  return (
    <nav
      aria-label={t('label')}
      className="pt-bar fixed inset-x-0 bottom-0 z-30 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+8px)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-md items-center justify-around gap-1">
        {PATIENT_NAV.map((item) => {
          const active = isActivePath(pathname, item);
          const Icon = item.icon;
          const label = t(`items.${item.key}`);
          const showDot = (item.badge === 'unread' && unread > 0) || (item.badge === 'messages' && messages.data > 0);
          return (
            <li key={item.key} className="flex">
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-11 items-center justify-center gap-2 rounded-full text-sm font-semibold',
                  active ? cn('px-4', patientTokens.navItemActive) : cn('w-11', patientTokens.navItemIdle),
                  tokens.focusRing,
                )}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={active ? 2 : 1.75} />
                <span className={cn('whitespace-nowrap', !active && 'sr-only')}>{label}</span>
                {showDot ? (
                  <span aria-hidden="true" className={cn('absolute end-2 top-2 size-2 rounded-full', tokens.dotBrand)} />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
