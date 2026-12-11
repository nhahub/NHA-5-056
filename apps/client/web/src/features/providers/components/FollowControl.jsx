'use client';
import { createContext, useContext } from 'react';
import { useTranslations } from 'next-intl';
import { UserPlus, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Link, usePathname } from '@/i18n/navigation';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useFollowStates, useToggleFollow } from '../hooks/useFollowing';
const Context = createContext(null);
export function FollowScope({providers,children}) {
  const value = useFollowStates(providers);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
/** variant="icon": a square follow button for cards (no follower count). */
export function FollowControl({provider,variant}) {
  const context = useContext(Context);
  return context ? <Control provider={provider} context={context} variant={variant}/> : <FollowScope providers={[provider]}><ScopedControl provider={provider} variant={variant}/></FollowScope>;
}
function ScopedControl({provider,variant}) { return <Control provider={provider} context={useContext(Context)} variant={variant}/>; }
const ICON_BUTTON = 'inline-flex size-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface text-content transition-[background-color,border-color,transform] duration-200 hover:border-line-strong hover:bg-surface-secondary active:scale-95 disabled:pointer-events-none disabled:opacity-50';
function Control({provider,context,variant}) {
  const t = useTranslations('patient.discovery');
  const pathname = usePathname();
  const {me,patient,query,states} = context;
  const state = states[provider.id];
  const action = useToggleFollow(provider.id,me.data?.id);
  const count = state ? state.followerCount : provider.followerCount;
  const following = state?.isFollowing === true;
  async function toggle() { try { if(await action.toggle(following)) toast.success(t(following?'unfollowed':'followed')); } catch { toast.error(t('followError')); } }
  if (variant === 'icon') {
    if (me.isPending || me.isError || (me.data && !patient) || (patient && query.isError)) return null;
    const label = t(following ? 'unfollow' : 'follow');
    if (!me.data) return <Link className={cn(ICON_BUTTON, tokens.focusRing)} href={{pathname:'/auth/login',query:{returnTo:pathname}}} aria-label={label} title={label}><UserPlus className="size-5" strokeWidth={1.9} aria-hidden="true"/></Link>;
    return <button type="button" className={cn(ICON_BUTTON, tokens.focusRing, following && 'border-primary bg-primary-soft text-primary hover:bg-primary-soft')} disabled={!state || action.pending || (!following && (provider.isAvailable===false || provider.hidden))} aria-label={label} aria-pressed={following} title={label} onClick={toggle}>{action.pending ? <Spinner className="size-5"/> : following ? <UserCheck className="size-5" strokeWidth={1.9} aria-hidden="true"/> : <UserPlus className="size-5" strokeWidth={1.9} aria-hidden="true"/>}</button>;
  }
  return <div className="flex flex-wrap items-center gap-2">
    {count != null && <span className="inline-flex items-center gap-1 text-xs text-content-secondary"><Users className="size-4" aria-hidden="true"/>{t('followers',{count})}</span>}
    {me.isPending ? <span role="status" className="text-xs text-content-secondary">{t('loading')}</span> : me.isError ? <Button variant="secondary" size="sm" onClick={()=>me.refetch()}>{t('retry')}</Button> : !me.data ? <Link className={buttonVariants({variant:'secondary',size:'sm'})} href={{pathname:'/auth/login',query:{returnTo:pathname}}}>{t('follow')}</Link> : patient ? query.isError ? <Button variant="secondary" size="sm" onClick={()=>query.refetch()}>{t('retry')}</Button> : <Button variant="secondary" size="sm" disabled={!state || action.pending || (!following && (provider.isAvailable===false || provider.hidden))} loading={action.pending} aria-label={t(following?'unfollow':'follow')} aria-pressed={following} onClick={toggle}>{following?<UserCheck className="size-4"/>:<UserPlus className="size-4"/>}{t(following?(provider.hidden?'unfollow':'following'):'follow')}</Button> : null}
  </div>;
}
