'use client';

import { ChevronsUpDown, ExternalLink, Languages, LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useSmoothTheme } from '@/features/patient/hooks/useSmoothSwitch';
import { DropdownMenu } from 'radix-ui';
import { tokens } from '@/components/ui/tokens';
import { useLogout } from '@/features/auth/hooks/useAuthMutations';
import { useMounted } from '@/hooks/useMounted';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useNavState } from '../../hooks/useNavState';
import { publicProfilePath } from '../../lib/slug';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { useProviderSession } from './session-context';

const itemClass = cn(
  'flex h-10 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium outline-none select-none',
  tokens.menuItemHighlight,
  tokens.text,
);

/** Account, theme, language and sign-out. `variant="bar"` is the avatar button in the phone top bar. */
export function AccountMenu({ collapsed = false, variant = 'sidebar' }) {
  const t = useTranslations('provider.account');
  const tc = useTranslations('common');
  const user = useProviderSession();
  const { profile, email, approved } = useNavState();
  const logout = useLogout();
  const { resolvedTheme, toggle, useSystem } = useSmoothTheme();
  const mounted = useMounted();
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const name = profile?.fullName || user?.fullName || '';
  const mail = email || user?.email || '';
  const isDark = mounted && resolvedTheme === 'dark';
  const nextLocale = locale === 'ar' ? 'en' : 'ar';
  const isBar = variant === 'bar';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {isBar ? (
          <button type="button" aria-label={t('open')} className={cn('rounded-full', tokens.focusRing)}>
            <ProviderAvatar name={name} photoUrl={profile?.photoUrl} size={36} />
          </button>
        ) : (
          <button
            type="button"
            aria-label={collapsed ? t('open') : undefined}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg text-start transition-colors',
              collapsed ? 'justify-center p-1' : 'p-2',
              tokens.hoverFill,
              tokens.focusRing,
            )}
          >
            <ProviderAvatar name={name} photoUrl={profile?.photoUrl} size={36} />
            {collapsed ? null : (
              <>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-sm leading-5 font-semibold', tokens.text)}>{name}</span>
                  <span className={cn('block truncate text-xs leading-[18px]', tokens.textMuted)} dir="ltr">
                    {mail}
                  </span>
                </span>
                <ChevronsUpDown aria-hidden="true" className={cn('size-4 shrink-0', tokens.textMuted)} />
              </>
            )}
          </button>
        )}
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          side={isBar ? 'bottom' : 'top'}
          align={isBar ? 'end' : 'start'}
          sideOffset={8}
          collisionPadding={12}
          className={cn('pv-menu z-50 w-64 rounded-xl border p-1.5 shadow-lg', tokens.overlaySurface, tokens.border)}
        >
          <DropdownMenu.Label className="px-2.5 pt-1.5 pb-2">
            <span className={cn('block truncate text-sm font-semibold', tokens.text)}>{name}</span>
            <span className={cn('block truncate text-xs', tokens.textMuted)} dir="ltr">
              {mail}
            </span>
          </DropdownMenu.Label>
          <DropdownMenu.Separator className={cn('my-1 h-px', tokens.divider)} />

          {process.env.NEXT_PUBLIC_COMMUNITY_ENABLED==='true'&&<DropdownMenu.Item asChild className={itemClass}><Link href="/community"><ExternalLink size={16}/>{locale==='ar'?'المجتمع':'Community'}</Link></DropdownMenu.Item>}
          {approved && profile ? (
            <DropdownMenu.Item asChild className={itemClass}>
              <Link href={publicProfilePath(profile)} target="_blank" rel="noopener">
                <ExternalLink aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t('publicProfile')}
              </Link>
            </DropdownMenu.Item>
          ) : null}

          <DropdownMenu.Item className={itemClass} onSelect={toggle}>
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

          <DropdownMenu.Item className={itemClass} onSelect={() => router.replace(pathname, { locale: nextLocale })}>
            <Languages aria-hidden="true" className="size-4" strokeWidth={1.75} />
            <span lang={nextLocale}>{tc('language.switchTo')}</span>
          </DropdownMenu.Item>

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
