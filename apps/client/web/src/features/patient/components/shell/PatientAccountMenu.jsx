'use client';

import { Languages, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { DropdownMenu } from 'radix-ui';
import { tokens } from '@/components/ui/tokens';
import { useLogout } from '@/features/auth/hooks/useAuthMutations';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { useMounted } from '@/hooks/useMounted';
import { cn } from '@/lib/utils/cn';
import { useSmoothLocale, useSmoothTheme } from '../../hooks/useSmoothSwitch';
import { usePatientSession } from './session-context';
import { usePatientProfileQuery } from '@/features/patient-profile/hooks/usePatientProfile';

const itemClass = cn(
  'flex h-10 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium outline-none select-none',
  tokens.menuItemHighlight,
  tokens.text,
);

/** Avatar button that opens: theme, language and sign-out. `side` / `align` say where the menu opens. */
export function PatientAccountMenu({ side = 'bottom', align = 'end', withLabel = false, expanded = false, avatarSize = 28, centered = false }) {
  const t = useTranslations('patient.account');
  const tc = useTranslations('common');
  const feedback = useTranslations('common.feedback');
  const user = usePatientSession();
  // the profile photo (and the name as the patient edited it) come from the profile, shared with the profile page
  const profile = usePatientProfileQuery().data?.profile;
  const displayName = profile?.displayName || profile?.fullName || user?.fullName;
  const logout = useLogout();
  const { resolvedTheme, toggle: toggleTheme, useSystem } = useSmoothTheme();
  const { next: nextLocale, switchLocale } = useSmoothLocale();
  const mounted = useMounted();

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={t('open')}
          className={cn(
            centered
              ? 'flex w-full flex-col items-center gap-2 rounded-2xl p-2'
              : withLabel
                ? 'flex w-full items-center gap-3 rounded-full p-1'
                : 'rounded-full',
            tokens.focusRing,
          )}
        >
          <ProviderAvatar name={displayName} photoUrl={profile?.photoUrl ?? null} size={avatarSize} />
          {withLabel ? (
            <span
              className={cn(
                'min-w-0 overflow-hidden whitespace-nowrap transition-[opacity,max-width] duration-300',
                centered ? 'max-w-full text-center' : 'text-start',
                expanded ? (centered ? 'opacity-100 delay-100' : 'max-w-[160px] opacity-100 delay-100') : centered ? 'opacity-0' : 'max-w-0 opacity-0',
              )}
            >
              <span className={cn('block truncate text-xs leading-4 font-semibold', tokens.text)}>{displayName}</span>
              <span className={cn('block truncate text-[10px] leading-3', tokens.textMuted)} dir="ltr">
                {user?.email}
              </span>
            </span>
          ) : null}
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className={cn('z-50 w-64 rounded-xl border p-1.5 shadow-lg', tokens.overlaySurface, tokens.border)}
        >
          <DropdownMenu.Label className="px-2.5 pt-1.5 pb-2">
            <span className={cn('block truncate text-sm font-semibold', tokens.text)}>{displayName}</span>
            <span className={cn('block truncate text-xs', tokens.textMuted)} dir="ltr">
              {user?.email}
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className={cn('my-1 h-px', tokens.divider)} />

          <DropdownMenu.Item className={itemClass} onSelect={toggleTheme}>
            {isDark ? (
              <Sun aria-hidden="true" className="size-4" strokeWidth={1.75} />
            ) : (
              <Moon aria-hidden="true" className="size-4" strokeWidth={1.75} />
            )}
            {isDark ? tc('theme.toLight') : tc('theme.toDark')}
          </DropdownMenu.Item>

          <DropdownMenu.Item className={itemClass} onSelect={useSystem}>
            <Monitor aria-hidden="true" className="size-4" strokeWidth={1.75} />
            {tc('theme.system')}
          </DropdownMenu.Item>

          <DropdownMenu.Item className={itemClass} onSelect={switchLocale}>
            <Languages aria-hidden="true" className="size-4" strokeWidth={1.75} />
            <span lang={nextLocale}>{tc('language.switchTo')}</span>
          </DropdownMenu.Item>

          <DropdownMenu.Item asChild className={itemClass}><Link href="/patient/reports">{feedback('myReports')}</Link></DropdownMenu.Item>
          <DropdownMenu.Separator className={cn('my-1 h-px', tokens.divider)} />
          <DropdownMenu.Item
            className={cn(itemClass, tokens.textError)}
            disabled={logout.isPending}
            onSelect={() => logout.mutate()}
          >
            <LogOut aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={1.75} />
            {tc('session.logout')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
