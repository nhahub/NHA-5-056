
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/layout/ConsoleActions.tsx
 * ------------------------------------------------------------------
 * The action cluster shared by the Home navbar and the dashboard top bar:
 * command-palette trigger, notifications, theme switch, account menu and the
 * primary create action.
 *
 * The Ctrl/Cmd+K shortcut lives in `@/hooks/useCommandPalette`; the caller
 * renders <CommandPalette> with the state it returns.
 */

import { useCallback, useEffect, useState } from 'react'
import { Bell, Globe, Plus, Search } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { RoleBadge } from '@/features/dashboard/components/RoleBadge'
import {
  fetchAdminNotifications,
  adminNotificationChanges, safeNotificationLink,
  markAllAdminNotificationsRead,
  markAdminNotificationRead,
  type AdminConsoleNotification,
} from '@/features/dashboard/services/notifications'
import { useAuth } from '@/hooks/useAuth'
import { getRoleAvatarClasses } from '@/lib/roleIdentity'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'
import { ROLE_LABELS } from '@/types/enums'
import { useAdminLocale } from '@/features/services/i18n'

import { ThemeToggle } from './ThemeToggle'

interface ConsoleActionsProps {
  /** Light text / translucent hover, for the transparent bar over the hero. */
  onHero?: boolean
  /** Render the primary create action (default true). */
  showPrimaryAction?: boolean
  onOpenPalette: () => void
  className?: string
}

export function ConsoleActions({
  onHero = false,
  showPrimaryAction = true,
  onOpenPalette,
  className,
}: ConsoleActionsProps) {
  const { text: adminText } = useAdminTextLocale()

  const { user, token, logout } = useAuth()
  const { locale, toggleLocale } = useAdminLocale()
  const [notifications, setNotifications] = useState<AdminConsoleNotification[]>([])
  const [unread, setUnread] = useState(0)

  const [notificationError,setNotificationError] = useState(false)
  const [notificationLoading,setNotificationLoading] = useState(true)
  const refreshNotifications = useCallback(async (signal?:AbortSignal) => {
    if (!token) return
    try { const res=await fetchAdminNotifications(5,{},signal);if(signal?.aborted)return;setNotifications(res.notifications);setUnread(res.unreadCount);setNotificationError(false) }
    catch { if(!signal?.aborted)setNotificationError(true) }
    finally {if(!signal?.aborted)setNotificationLoading(false)}
  }, [token])
  useEffect(() => {
    if(!token)return
    let controller:AbortController|null=null
    const stop=()=>{controller?.abort();controller=null}
    const start=()=>{if(document.visibilityState!=='visible'||!navigator.onLine){stop();return}if(controller)return;controller=new AbortController();const signal=controller.signal;void (async()=>{let cursor:string|undefined;await refreshNotifications(signal);while(!signal.aborted){try{const r=await adminNotificationChanges(cursor,signal);if(signal.aborted)return;if(r.revision!==cursor){cursor=r.revision;await refreshNotifications(signal);window.dispatchEvent(new Event('tabibi:notifications-refresh-center'))}}catch{if(signal.aborted)return;setNotificationError(true);await new Promise(resolve=>setTimeout(resolve,5000));}}})();}
    const onRefresh=()=>{if(controller)void refreshNotifications(controller.signal)}
    const initial=window.setTimeout(start,0)
    window.addEventListener('tabibi:services-updated',onRefresh);window.addEventListener('tabibi:notifications-updated',onRefresh);window.addEventListener('focus',start);window.addEventListener('online',start);window.addEventListener('offline',stop);document.addEventListener('visibilitychange',start)
    return()=>{window.clearTimeout(initial);stop();window.removeEventListener('tabibi:services-updated',onRefresh);window.removeEventListener('tabibi:notifications-updated',onRefresh);window.removeEventListener('focus',start);window.removeEventListener('online',start);window.removeEventListener('offline',stop);document.removeEventListener('visibilitychange',start)}
  }, [token,refreshNotifications])
  const handleNotificationSelect = async (n: AdminConsoleNotification) => {
    if(!n.isRead)try{await markAdminNotificationRead(n.id)}catch{setNotificationError(true)}
  }
  const handleMarkAllRead = async () => {try{await markAllAdminNotificationsRead()}catch{setNotificationError(true)}}

  const iconButtonClass = cn(
    'rounded-full',
    onHero && 'text-[var(--hero-fg)] hover:bg-[var(--glass)] hover:text-[var(--hero-fg)]',
  )

  return (
    <div className={cn('flex min-w-0 items-center gap-1.5', className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(iconButtonClass, 'max-sm:hidden')}
        onClick={onOpenPalette}
        aria-label={adminText("Search modules")}
        aria-keyshortcuts="Control+K Meta+K"
      >
        <Search aria-hidden="true" className="h-4 w-4" />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(iconButtonClass, 'relative')}
            aria-label={adminText("Notifications{p0}", {p0: String(unread > 0 ? ` (${unread} unread)` : '')})}
          >
            <Bell aria-hidden="true" className="h-4 w-4" />
            {unread > 0 && (
              <span
                aria-hidden="true"
                className="absolute end-0 top-0 min-w-4 rounded-full bg-destructive px-1 text-[10px] text-white"
              >{unread>99?'99+':unread}</span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          collisionPadding={12}
          className="w-80 max-w-[calc(100vw-2rem)]"
        >
          <div className="flex items-center justify-between px-2 py-1.5">
            <DropdownMenuLabel className="p-0">
              {locale === 'ar' ? 'الإشعارات' : 'Notifications'}
            </DropdownMenuLabel>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="text-xs font-medium text-primary hover:underline"
              >
                {locale === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all read'}
              </button>
            )}
          </div>
          <DropdownMenuSeparator />
          {notificationError && <p role="alert" className="px-2 py-2 text-xs text-destructive">{locale==='ar'?'تعذر تحميل أو تحديث الإشعارات':'Could not load or update notifications'}</p>}
          {notificationLoading && <p role="status" className="px-2 py-2 text-xs">{locale==='ar'?'جارٍ التحميل':'Loading…'}</p>}
          {!notificationLoading && !notificationError && notifications.length === 0 && (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              {locale === 'ar' ? 'لا توجد إشعارات جديدة.' : 'You are all caught up.'}
            </p>
          )}
          {notifications.map((notification) => (
            <DropdownMenuItem key={notification.id} asChild>
              <Link
                to={safeNotificationLink(notification.link)}
                onClick={() => void handleNotificationSelect(notification)}
                className={cn(
                  'min-w-0 flex-col items-start gap-0.5',
                  !notification.isRead && 'bg-primary/5',
                )}
              >
                <span className="flex w-full items-center gap-1.5 truncate text-sm font-medium">
                  {!notification.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                  <span className="truncate">{locale === 'ar' ? notification.titleAr : notification.title}</span>
                </span>
                <span className="w-full truncate text-xs text-muted-foreground">
                  {locale === 'ar' ? notification.bodyAr : notification.body}
                </span>
                <span className="text-[10px] text-muted-foreground">{new Date(notification.createdAt).toLocaleString(locale==='ar'?'ar-EG':'en-GB')}</span>
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild><Link to={ROUTES.notifications}>{locale==='ar'?'عرض كل الإشعارات':'View all notifications'}</Link></DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn('h-9 gap-1 rounded-full px-2.5 text-xs font-medium', onHero && 'text-[var(--hero-fg)] hover:bg-[var(--glass)] hover:text-[var(--hero-fg)]')}
        onClick={toggleLocale}
        aria-label={locale === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      >
        <Globe aria-hidden="true" className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{locale === 'ar' ? 'EN' : 'العربية'}</span>
      </Button>

      <ThemeToggle className={cn(onHero && 'text-[var(--hero-fg)] hover:bg-[var(--glass)]')} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className={cn(
              'h-10 max-w-[12rem] gap-2 rounded-full px-1.5',
              onHero && 'text-[var(--hero-fg)] hover:bg-[var(--glass)] hover:text-[var(--hero-fg)]',
            )}
            aria-label={adminText("Account menu")}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
                user ? getRoleAvatarClasses(user.role) : 'bg-secondary text-secondary-foreground',
              )}
            >
              {user?.name?.charAt(0).toUpperCase() ?? '?'}
            </span>
            {user && (
              <span className="hidden min-w-0 text-start leading-tight xl:block">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                <span className={cn('block truncate text-[11px]', onHero ? 'text-[var(--hero-muted)]' : 'text-muted-foreground')}>
                  {adminText(ROLE_LABELS[user.role])}
                </span>
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" collisionPadding={12} className="w-56 max-w-[calc(100vw-2rem)]">
          {user && (
            <>
              <DropdownMenuLabel className="flex min-w-0 flex-col gap-1.5">
                <span className="truncate">{user.name}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {user.email}
                </span>
                <RoleBadge role={user.role} className="w-fit" />
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem asChild>
            <Link to={ROUTES.profile}>{adminText("Profile")}</Link>
          </DropdownMenuItem>
          {/* TODO: no account-settings route exists yet — wire it when it ships. */}
          <DropdownMenuItem disabled>{adminText("Settings")}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void logout()}>{adminText("Sign out")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {showPrimaryAction && (
        <Button asChild size="sm" className="ms-1 rounded-full px-4 max-lg:hidden">
          <Link to={ROUTES.finance.topups}>
            <Plus aria-hidden="true" className="h-4 w-4" />{adminText("Record top-up")}</Link>
        </Button>
      )}
    </div>
  )
}
