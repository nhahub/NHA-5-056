'use client';
import { createContext, useContext } from 'react';
import { useTranslations } from 'next-intl';
import { UserPlus, UserCheck, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Link, usePathname } from '@/i18n/navigation';
import { Button, buttonVariants } from '@/components/ui/Button';
import { useFollowStates, useToggleFollow } from '../hooks/useFollowing';
const Context = createContext(null);
export function FollowScope({providers,children}) {
  const value = useFollowStates(providers);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function FollowControl({provider}) {
  const context = useContext(Context);
  return context ? <Control provider={provider} context={context}/> : <FollowScope providers={[provider]}><ScopedControl provider={provider}/></FollowScope>;
}
function ScopedControl({provider}) { return <Control provider={provider} context={useContext(Context)}/>; }
function Control({provider,context}) {
  const t = useTranslations('patient.discovery');
  const pathname = usePathname();
  const {me,patient,query,states} = context;
  const state = states[provider.id];
  const action = useToggleFollow(provider.id,me.data?.id);
  const count = state ? state.followerCount : provider.followerCount;
  const following = state?.isFollowing === true;
  async function toggle() { try { if(await action.toggle(following)) toast.success(t(following?'unfollowed':'followed')); } catch { toast.error(t('followError')); } }
  return <div className="flex flex-wrap items-center gap-2">
    {count != null && <span className="inline-flex items-center gap-1 text-xs text-content-secondary"><Users className="size-4" aria-hidden="true"/>{t('followers',{count})}</span>}
    {me.isPending ? <span role="status" className="text-xs text-content-secondary">{t('loading')}</span> : me.isError ? <Button variant="secondary" size="sm" onClick={()=>me.refetch()}>{t('retry')}</Button> : !me.data ? <Link className={buttonVariants({variant:'secondary',size:'sm'})} href={{pathname:'/auth/login',query:{returnTo:pathname}}}>{t('follow')}</Link> : patient ? query.isError ? <Button variant="secondary" size="sm" onClick={()=>query.refetch()}>{t('retry')}</Button> : <Button variant="secondary" size="sm" disabled={!state || action.pending || (!following && (provider.isAvailable===false || provider.hidden))} loading={action.pending} aria-label={t(following?'unfollow':'follow')} aria-pressed={following} onClick={toggle}>{following?<UserCheck className="size-4"/>:<UserPlus className="size-4"/>}{t(following?(provider.hidden?'unfollow':'following'):'follow')}</Button> : null}
  </div>;
}
